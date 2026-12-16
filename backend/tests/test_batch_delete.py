"""Deleting an uploaded calling list."""

from __future__ import annotations

import pytest
from sqlalchemy import delete, select

from app.db import SessionLocal, system_scope
from app.models import Contact, LeadBatch, Task


@pytest.fixture
def batch(seeded):
    """A list of three cold numbers and one that became a lead."""
    db = SessionLocal()
    with system_scope():
        row = LeadBatch(name="Delete me", total_rows=4, imported_rows=4,
                        duplicate_rows=0, invalid_rows=0)
        db.add(row)
        db.flush()
        contacts = [
            Contact(first_name=f"Droppzz{i}", phone=f"+91955000000{i}", batch_id=row.id,
                    owner_id=seeded["carol_id"], stage="new", is_lead=i == 0)
            for i in range(4)
        ]
        db.add_all(contacts)
        db.flush()
        db.add(Task(contact_id=contacts[1].id, assigned_to=seeded["carol_id"],
                    title="Call back", status="pending"))
        db.commit()
        batch_id, ids = row.id, [c.id for c in contacts]
    yield batch_id, ids
    with system_scope():
        db.execute(delete(Task).where(Task.contact_id.in_(ids)))
        db.execute(delete(Contact).where(Contact.id.in_(ids)))
        db.execute(delete(LeadBatch).where(LeadBatch.id == batch_id))
        db.commit()
    db.close()


def _alive(ids) -> set[int]:
    with SessionLocal() as db, system_scope():
        return set(db.execute(
            select(Contact.id).where(Contact.id.in_(ids), Contact.deleted_at.is_(None))
        ).scalars())


def test_deleting_a_list_removes_its_numbers_but_keeps_leads(client, owner_h, batch):
    batch_id, ids = batch
    resp = client.delete(f"/lead-batches/{batch_id}", headers=owner_h)
    assert resp.status_code == 200, resp.text
    assert resp.json() == {"deleted": 3, "kept": 1}
    assert _alive(ids) == {ids[0]}
    assert batch_id not in [b["id"] for b in client.get("/lead-batches", headers=owner_h).json()]
    with SessionLocal() as db, system_scope():
        assert db.execute(select(Task.status).where(Task.contact_id == ids[1])).scalar_one() == "cancelled"
    assert client.delete(f"/lead-batches/{batch_id}", headers=owner_h).status_code == 404


def test_leads_go_too_when_asked(client, owner_h, batch):
    batch_id, ids = batch
    resp = client.delete(f"/lead-batches/{batch_id}?include_leads=true", headers=owner_h)
    assert resp.json() == {"deleted": 4, "kept": 0}
    assert _alive(ids) == set()


def test_only_the_owner_may_delete_a_list(client, alice_h, carol_h, batch):
    batch_id, ids = batch
    for headers in (alice_h, carol_h):
        assert client.delete(f"/lead-batches/{batch_id}", headers=headers).status_code == 403
    assert _alive(ids) == set(ids)
