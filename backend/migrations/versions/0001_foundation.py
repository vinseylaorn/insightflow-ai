"""Establish a revision marker without creating business tables."""

revision = "0001_foundation"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Alembic records the baseline in its own version table."""


def downgrade() -> None:
    """The baseline owns no tables."""
