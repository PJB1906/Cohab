"""Nullable acceptance and privacy events. Never infer consent on upgrade."""
import sqlalchemy as sa
from alembic import op

revision = "e9a25432d081"
down_revision = "b56133f21a92"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("user", sa.Column("policy_version", sa.String()))
    op.add_column("user", sa.Column("adult_confirmed", sa.Boolean()))
    for name in ("accepted_at", "id_submitted_at", "deletion_requested_at"):
        op.add_column("user", sa.Column(name, sa.DateTime(timezone=True)))


def downgrade() -> None:
    # Archive any live declarations and requests before rolling back the schema.
    for name in ("deletion_requested_at", "id_submitted_at", "accepted_at", "adult_confirmed", "policy_version"):
        op.drop_column("user", name)
