"""Private assistant threads and usage."""

from alembic import op

from app.models.assistant import assistant_tables, db

revision = "0004_assistant"
down_revision = "0003_commerce"


def upgrade() -> None:
    db.create_all(op.get_bind(), tables=assistant_tables, checkfirst=False)


def downgrade() -> None:
    db.drop_all(op.get_bind(), tables=assistant_tables, checkfirst=False)
