"""What the cold callers have done with the numbers they were given.

One row per number, not per call: the owner is asking where each client stands.
Numbers handed out but not yet rung are listed too, since "nobody has called
this" is half of the answer.
"""

from __future__ import annotations

import csv
import io
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import StreamingResponse
from sqlalchemy import Select, func, or_, select

from app.db import system_scope
from app.deps import PageDep, SessionDep, rate_limit_lists, require
from app.models import ROLE_COLD_CALLER, CallLog, Contact, ContactAssignment, User
from app.schemas import CallerReview, ReviewCaller, ReviewRow

router = APIRouter(tags=["caller-review"])

# "Today" is the firm's working day, not the server's.
FIRM_TZ = ZoneInfo("Asia/Kolkata")
NOT_CALLED = "not_called"


def _since(days: int | None) -> datetime | None:
    """Midnight starting a window of ``days`` calendar days that ends today."""
    if not days:
        return None
    midnight = datetime.now(FIRM_TZ).replace(hour=0, minute=0, second=0, microsecond=0)
    return (midnight - timedelta(days=days - 1)).astimezone(timezone.utc)


def _callers(db: SessionDep) -> dict[int, str]:
    """Every cold caller, departed ones included: their calls still happened."""
    rows = db.execute(
        select(User.id, User.name)
        .where(User.role == ROLE_COLD_CALLER)
        .order_by(User.name)
    ).all()
    return {r.id: r.name for r in rows}


def _query(ids: list[int], since: datetime | None, outcome: str | None) -> Select:
    """Contacts with their latest call, latest remark and call count."""
    calls = select(CallLog).where(CallLog.caller_id.in_(ids))
    if since:
        calls = calls.where(CallLog.created_at >= since)
    calls = calls.subquery()

    def newest(stmt: Select) -> Select:
        return stmt.distinct(calls.c.contact_id).order_by(
            calls.c.contact_id, calls.c.created_at.desc(), calls.c.id.desc()
        )

    latest = newest(select(calls)).subquery()
    remark = newest(
        select(calls.c.contact_id, calls.c.notes).where(
            func.trim(func.coalesce(calls.c.notes, "")) != ""
        )
    ).subquery()
    counts = (
        select(calls.c.contact_id, func.count().label("n"))
        .group_by(calls.c.contact_id)
        .subquery()
    )

    stmt = (
        select(
            Contact,
            latest.c.outcome,
            latest.c.temperature,
            latest.c.created_at.label("called_at"),
            latest.c.caller_id,
            remark.c.notes,
            counts.c.n,
        )
        .outerjoin(latest, latest.c.contact_id == Contact.id)
        .outerjoin(remark, remark.c.contact_id == Contact.id)
        .outerjoin(counts, counts.c.contact_id == Contact.id)
        .where(Contact.deleted_at.is_(None))
        .where(
            or_(
                Contact.owner_id.in_(ids),
                Contact.id.in_(
                    select(ContactAssignment.contact_id).where(
                        ContactAssignment.user_id.in_(ids)
                    )
                ),
                # Called and since taken back: the remarks still matter.
                Contact.id.in_(
                    select(CallLog.contact_id).where(CallLog.caller_id.in_(ids))
                ),
            )
        )
    )
    # A date window asks what was done in it, so untouched numbers drop out.
    if since:
        stmt = stmt.where(latest.c.contact_id.is_not(None))
    if outcome == NOT_CALLED:
        stmt = stmt.where(latest.c.contact_id.is_(None))
    elif outcome:
        stmt = stmt.where(latest.c.outcome == outcome)
    return stmt


def _ordered(stmt: Select) -> Select:
    called_at = stmt.selected_columns.called_at
    return stmt.order_by(
        called_at.desc().nulls_last(), Contact.created_at.desc(), Contact.id.desc()
    )


def _rows(db: SessionDep, records, callers: dict[int, str]) -> list[ReviewRow]:
    ids = [r.Contact.id for r in records]
    holders: dict[int, set[int]] = {r.Contact.id: {r.Contact.owner_id} for r in records}
    for contact_id, user_id in db.execute(
        select(ContactAssignment.contact_id, ContactAssignment.user_id).where(
            ContactAssignment.contact_id.in_(ids)
        )
    ):
        holders[contact_id].add(user_id)

    return [
        ReviewRow(
            contact_id=r.Contact.id,
            name=r.Contact.full_name,
            phone=r.Contact.phone,
            assigned_to=sorted(
                callers[u] for u in holders[r.Contact.id] if u in callers
            ),
            calls=r.n or 0,
            outcome=r.outcome,
            temperature=r.temperature,
            remark=r.notes,
            last_called_at=r.called_at,
            last_caller=callers.get(r.caller_id),
        )
        for r in records
    ]


@router.get(
    "/owner/caller-review",
    response_model=CallerReview,
    dependencies=[Depends(rate_limit_lists), Depends(require("callers.review"))],
)
def caller_review(
    db: SessionDep,
    page: PageDep,
    request: Request,
    caller_id: int | None = None,
    days: int | None = Query(default=None, ge=1, le=365),
    outcome: str | None = None,
) -> CallerReview:
    with system_scope():
        callers = _callers(db)
        ids = [i for i in callers if caller_id is None or i == caller_id]
        stmt = _query(ids, _since(days), outcome)
        total = db.execute(select(func.count()).select_from(stmt.subquery())).scalar_one()
        records = db.execute(
            _ordered(stmt).limit(page.limit).offset(page.offset)
        ).all()
        items = _rows(db, records, callers)

    request.state.audit.add(returned_count=len(items), total_in_scope=total)
    return CallerReview(
        items=items,
        total=total,
        limit=page.limit,
        offset=page.offset,
        has_more=page.offset + len(items) < total,
        callers=[ReviewCaller(id=i, name=n) for i, n in callers.items()],
    )


def _cell(value: str | None) -> str:
    """Typed text must not run as a formula when the sheet is opened."""
    value = value or ""
    return f"'{value}" if value.startswith(("=", "+", "-", "@")) else value


def _when(value: datetime | None) -> str:
    return f"{value.astimezone(FIRM_TZ):%Y-%m-%d %H:%M}" if value else ""


@router.get(
    "/owner/caller-review/export",
    dependencies=[Depends(require("contacts.export"))],
)
def export_caller_review(
    db: SessionDep,
    request: Request,
    caller_id: int | None = None,
    days: int | None = Query(default=None, ge=1, le=365),
    outcome: str | None = None,
) -> StreamingResponse:
    """The same rows as the screen, all of them, with each number's remarks."""
    since = _since(days)
    with system_scope():
        callers = _callers(db)
        ids = [i for i in callers if caller_id is None or i == caller_id]
        records = db.execute(_ordered(_query(ids, since, outcome))).all()
        rows = _rows(db, records, callers)

        history: dict[int, list[str]] = {}
        stmt = (
            select(CallLog)
            .where(CallLog.caller_id.in_(ids))
            .where(CallLog.contact_id.in_([r.contact_id for r in rows]))
            .order_by(CallLog.created_at)
        )
        if since:
            stmt = stmt.where(CallLog.created_at >= since)
        for call in db.execute(stmt).scalars():
            history.setdefault(call.contact_id, []).append(
                f"{_when(call.created_at)} {callers[call.caller_id]} "
                f"[{call.outcome}] {call.notes or ''}".strip()
            )

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        ["name", "phone", "assigned_to", "calls", "latest_outcome", "temperature",
         "latest_remark", "last_called", "last_caller", "call_history"]
    )
    for r in rows:
        writer.writerow(
            [
                _cell(r.name), r.phone or "", ", ".join(r.assigned_to), r.calls,
                r.outcome or NOT_CALLED, r.temperature or "", _cell(r.remark),
                _when(r.last_called_at), r.last_caller or "",
                _cell("\n".join(history.get(r.contact_id, []))),
            ]
        )

    request.state.audit.add(exported_count=len(rows), format="csv")
    filename = f"cold-caller-review-{datetime.now(FIRM_TZ):%Y%m%d-%H%M}.csv"
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv",
        headers={"content-disposition": f'attachment; filename="{filename}"'},
    )
