"""Campus communities and opt-in group preferences."""
from alembic import op
from sqlalchemy import Column
from sqlalchemy.dialects.postgresql import JSONB

revision = "b56133f21a92"
down_revision = "d92af30c8b71"
branch_labels = depends_on = None
depends_on = None


def upgrade():
    op.add_column("user", Column("campus", JSONB(), nullable=True))


def downgrade():
    op.drop_column("user", "campus")
