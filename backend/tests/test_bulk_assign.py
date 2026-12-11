"""Handing many leads to staff at once."""

from __future__ import annotations

import pytest
from sqlalchemy import delete, select

from app.db import SessionLocal, system_scope
from app.models import Activity, Contact, ContactAssignment, Task

TAG = "Bulkzz"


@pytest.fixture
def leads(seeded):
    """Five of the owner's leads, findable by name and removed afterwards."""
    db = SessionLocal()
    with system_scope():
        rows = [
            Contact(first_name=f"{TAG}{i}", phone=f"+91933000000{i}",
                    owner_id=seeded["owner_id"], stage="new", is_lead=True)
            for i in range(5)
        ]
        db.add_all(rows)
        db.commit()
        ids = [r.id for r in rows]
    yield ids
    with system_scope():
        for model in (Activity, ContactAssignment, Task):
            db.execute(delete(model).where(model.contact_id.in_(ids)))
        db.execute(delete(Contact).where(Contact.id.in_(ids)))
        db.commit()
    db.close()


def _owners(ids) -> list[int]:
    with SessionLocal() as db, system_scope():
        return list(db.execute(select(Contact.owner_id).where(Contact.id.in_(ids))).scalars())


def _queue(client, headers) -> set[int]:
    body = client.get("/call-queue?limit=50", headers=headers).json()
    return {item["contact"]["id"] for item in body["items"]}


def _assign(client, headers, **body):
    return client.post("/contacts/bulk-assign", json=body, headers=headers)


def test_split_deals_leads_into_each_callers_queue(client, owner_h, carol_h, seeded, leads):
    users = [seeded["carol_id"], seeded["alice_id"]]
    resp = _assign(client, owner_h, filters={"q": TAG}, user_ids=users, mode="split")
    assert resp.status_code == 200, resp.text
    assert resp.json()["leads"] == 5
    assert [a["leads"] for a in resp.json()["assignees"]] == [3, 2]
    assert sorted(_owners(leads)) == sorted([users[0]] * 3 + [users[1]] * 2)
    assert len(_queue(client, carol_h) & set(leads)) == 3
    with SessionLocal() as db, system_scope():
        assert not db.execute(select(Task).where(Task.contact_id.in_(leads))).first()


def test_share_adds_everyone_and_keeps_the_owner(client, owner_h, alice_h, carol_h, seeded, leads):
    users = [seeded["carol_id"], seeded["alice_id"]]
    for expected in ([2, 2], [0, 0]):  # repeating it changes nothing
        resp = _assign(client, owner_h, contact_ids=leads[:2], user_ids=users, mode="share")
        assert resp.status_code == 200, resp.text
        assert [a["leads"] for a in resp.json()["assignees"]] == expected
    assert set(_owners(leads)) == {seeded["owner_id"]}
    assert _queue(client, carol_h) & set(leads) == set(leads[:2])


def test_only_the_owner_may_bulk_assign(client, alice_h, carol_h, seeded, leads):
    for headers in (alice_h, carol_h):
        resp = _assign(client, headers, contact_ids=leads,
                       user_ids=[seeded["alice_id"]], mode="split")
        assert resp.status_code == 403, resp.text
    assert set(_owners(leads)) == {seeded["owner_id"]}


def test_a_selection_is_required_and_staff_must_exist(client, owner_h, seeded, leads):
    nobody = _assign(client, owner_h, user_ids=[seeded["alice_id"]], mode="split")
    assert nobody.status_code == 400, nobody.text
    ghost = _assign(client, owner_h, contact_ids=leads, user_ids=[999999], mode="split")
    assert ghost.status_code == 400, ghost.text
    assert set(_owners(leads)) == {seeded["owner_id"]}


def test_splitting_after_a_share_leaves_one_person_per_lead(client, owner_h, carol_h, alice_h, seeded, leads):
    users = [seeded["carol_id"], seeded["alice_id"]]
    for mode in ("share", "split"):
        assert _assign(client, owner_h, contact_ids=leads, user_ids=users, mode=mode).status_code == 200
    carols, alices = _queue(client, carol_h) & set(leads), _queue(client, alice_h) & set(leads)
    assert not carols & alices
    assert carols | alices == set(leads)
