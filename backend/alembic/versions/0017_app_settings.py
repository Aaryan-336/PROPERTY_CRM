"""Firm-wide settings the owner edits from the app.

A key/value table, first used for the WhatsApp message the lead buttons send.

Revision ID: 0017
Revises: 0016
"""

from alembic import op
import sqlalchemy as sa

revision = "0017"
down_revision = "0016"
branch_labels = None
depends_on = None

APP_ROLE = "balaji_app"


def _role_exists(role: str) -> bool:
    return bool(
        op.get_bind()
        .execute(sa.text("SELECT 1 FROM pg_roles WHERE rolname = :r"), {"r": role})
        .scalar()
    )


def upgrade() -> None:
    op.create_table(
        "app_settings",
        sa.Column("key", sa.Text(), primary_key=True),
        sa.Column("value", sa.Text(), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )
    if not _role_exists(APP_ROLE):
        print(f"[0017] role {APP_ROLE!r} not present - skipping GRANT.")
        return
    op.execute(f"GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE app_settings TO {APP_ROLE}")


def downgrade() -> None:
    op.drop_table("app_settings")
