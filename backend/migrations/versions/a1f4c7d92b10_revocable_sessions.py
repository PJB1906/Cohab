"""Revocable sessions.

Existing cookies carry no version and are read as version 0, so deploying this
does not sign anyone out.

Revision ID: a1f4c7d92b10
Revises: e9a25432d081
"""

from alembic import op
import sqlalchemy as sa

revision = "a1f4c7d92b10"
down_revision = "e9a25432d081"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("user", sa.Column("session_version", sa.Integer(), nullable=False, server_default="0"))
    op.create_table(
        "revoked_session",
        sa.Column("sid", sa.String(), primary_key=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_revoked_session_expires_at", "revoked_session", ["expires_at"])


def downgrade() -> None:
    op.drop_index("ix_revoked_session_expires_at", table_name="revoked_session")
    op.drop_table("revoked_session")
    op.drop_column("user", "session_version")
