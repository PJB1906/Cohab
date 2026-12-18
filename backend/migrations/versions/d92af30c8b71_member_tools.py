"""Member tools, private chat media and listing review."""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "d92af30c8b71"
down_revision = "c4e2a8b1d9f3"
branch_labels = depends_on = None

fields = {
    "user": [
        sa.Column("activity_at", sa.DateTime(timezone=True)),
        sa.Column("push_token", sa.Text()),
        sa.Column("id_review", sa.String()),
        sa.Column("id_image", sa.Text()),
        sa.Column("alerts_seen", sa.DateTime(timezone=True)),
    ],
    "listing": [
        sa.Column("description", sa.String(800)),
        sa.Column("campus_km", sa.Float()),
        sa.Column("confirmed_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("review_status", sa.String()),
    ],
    "match_score": [sa.Column("plan", JSONB())],
    "saved_match": [sa.Column("note", sa.Text())],
    "message": [
        sa.Column("reply_id", sa.Uuid()),
        sa.Column("reactions", JSONB()),
        sa.Column("pinned", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("media_type", sa.String()),
        sa.Column("media_data", sa.Text()),
    ],
}


def upgrade():
    for table, columns in fields.items():
        for column in columns:
            op.add_column(table, column)


def downgrade():
    for table, columns in reversed(list(fields.items())):
        for column in reversed(columns):
            op.drop_column(table, column.name)
