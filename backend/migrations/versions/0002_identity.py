"""Accounts and tenant boundaries."""

from alembic import op

from app.models.identity import db, identity_tables

revision = "0002_identity"
down_revision = "0001_foundation"


def upgrade() -> None:
    db.create_all(op.get_bind(), tables=identity_tables, checkfirst=False)


def downgrade() -> None:
    db.drop_all(op.get_bind(), tables=identity_tables, checkfirst=False)
