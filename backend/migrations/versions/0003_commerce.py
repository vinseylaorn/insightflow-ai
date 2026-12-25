"""Retail facts and coverage."""

from alembic import op

from app.models.commerce import commerce_tables, db

revision = "0003_commerce"
down_revision = "0002_identity"


def upgrade() -> None:
    db.create_all(op.get_bind(), tables=commerce_tables, checkfirst=False)


def downgrade() -> None:
    db.drop_all(op.get_bind(), tables=commerce_tables, checkfirst=False)
