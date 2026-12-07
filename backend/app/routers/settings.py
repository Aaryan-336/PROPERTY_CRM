"""Firm-wide settings.

Reading and writing sit on different paths on purpose. Every lead list reads
the message to build its WhatsApp links, and auditing those reads would bury
the log; ``/settings`` is audited, so each change is on record.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from sqlalchemy import func

from app.deps import PrincipalDep, SessionDep, require
from app.models import AppSetting
from app.schemas import MessageTemplate, MessageTemplateUpdate

router = APIRouter(tags=["settings"])

WHATSAPP_MESSAGE_KEY = "whatsapp_message"


@router.get("/message-template", response_model=MessageTemplate)
def get_message_template(principal: PrincipalDep, db: SessionDep) -> MessageTemplate:
    """The saved message, or null until the owner has written one."""
    row = db.get(AppSetting, WHATSAPP_MESSAGE_KEY)
    return MessageTemplate(template=row.value if row else None)


@router.put(
    "/settings/message-template",
    response_model=MessageTemplate,
    dependencies=[Depends(require("settings.manage"))],
)
def set_message_template(
    payload: MessageTemplateUpdate, db: SessionDep, request: Request
) -> MessageTemplate:
    row = db.get(AppSetting, WHATSAPP_MESSAGE_KEY)
    before = row.value if row else None
    if row is None:
        db.add(AppSetting(key=WHATSAPP_MESSAGE_KEY, value=payload.template))
    else:
        row.value = payload.template
        row.updated_at = func.now()
    db.commit()

    request.state.audit.record_changes(
        {WHATSAPP_MESSAGE_KEY: before}, {WHATSAPP_MESSAGE_KEY: payload.template}
    )
    return MessageTemplate(template=payload.template)
