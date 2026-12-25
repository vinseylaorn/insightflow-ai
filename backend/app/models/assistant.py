"""Immutable chat schema, revision 0004."""

import sqlalchemy as sa

import app.models.commerce  # noqa: F401
from app.models.identity import C, S, db, fk, table

before = set(db.tables)
threads = table(
    "ai_conversations",
    fk("member_id", "business_members"),
    C("session_key", S, index=True, nullable=False),
    C("title", S(100), nullable=False),
    C("scope", S, nullable=False),
)
messages = table(
    "ai_messages",
    fk("conversation_id", "ai_conversations"),
    C("question", S, nullable=False),
    C("answer", sa.JSON, nullable=False),
    C("filters", sa.JSON, nullable=False),
    C("sensitive", sa.Boolean, nullable=False),
)
usage = table(
    "ai_usage",
    fk("member_id", "business_members"),
    C("provider", S, nullable=False),
    C("model", S, nullable=False),
    C("input_tokens", sa.Integer, nullable=False),
    C("output_tokens", sa.Integer, nullable=False),
    C("estimated_cost", sa.Numeric(20, 10)),
)
widgets = table(
    "dashboard_widgets",
    fk("member_id", "business_members"),
    C("session_key", S, nullable=False),
    C("scope", S, nullable=False),
    C("plan", sa.JSON, nullable=False),
    C("title", S, nullable=False),
)
assistant_tables = [t for t in db.sorted_tables if t.name not in before]
