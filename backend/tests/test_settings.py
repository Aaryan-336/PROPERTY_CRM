"""The firm's WhatsApp message."""

from __future__ import annotations

import pytest


@pytest.fixture(autouse=True)
def no_saved_message(seeded):
    from sqlalchemy import delete

    from app.db import SessionLocal, system_scope
    from app.models import AppSetting

    def clear() -> None:
        with SessionLocal() as db, system_scope():
            db.execute(delete(AppSetting))
            db.commit()

    clear()
    yield
    clear()


def test_owner_sets_the_message_and_every_role_reads_it(client, owner_h, alice_h, carol_h):
    assert client.get("/message-template", headers=owner_h).json() == {"template": None}

    for text in ("Hi {name}", "Hello {name}, {my_name} here.\nStill looking in {area}?"):
        resp = client.put(
            "/settings/message-template", json={"template": text}, headers=owner_h
        )
        assert resp.status_code == 200, resp.text
        for headers in (owner_h, alice_h, carol_h):
            assert client.get("/message-template", headers=headers).json() == {
                "template": text
            }


def test_only_the_owner_may_change_it(client, alice_h, carol_h):
    for headers in (alice_h, carol_h):
        resp = client.put(
            "/settings/message-template", json={"template": "Hi"}, headers=headers
        )
        assert resp.status_code == 403, resp.text


@pytest.mark.parametrize("text", ["", "   \n ", "x" * 1001])
def test_blank_or_oversized_messages_are_refused(client, owner_h, text):
    resp = client.put(
        "/settings/message-template", json={"template": text}, headers=owner_h
    )
    assert resp.status_code in (400, 422), resp.text
