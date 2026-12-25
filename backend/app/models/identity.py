"""Immutable schema for revision 0002. Add changes in subsequent revisions."""

from uuid import uuid4

import sqlalchemy as sa

from app.database.base import Base

db = Base.metadata
C = sa.Column
S = sa.String
T = sa.DateTime(timezone=True)


def table(name: str, *columns: sa.schema.SchemaItem) -> sa.Table:
    return sa.Table(
        name,
        db,
        C("id", S(36), primary_key=True, default=lambda: str(uuid4())),
        *columns,
        C("created_at", T, nullable=False, server_default=sa.func.now()),
        C(
            "updated_at",
            T,
            nullable=False,
            server_default=sa.func.now(),
            onupdate=sa.func.now(),
        ),
    )


def fk(name: str, parent: str) -> sa.Column[str]:
    return C(name, S(36), sa.ForeignKey(parent + ".id"), index=True, nullable=False)


users = table(
    "users",
    C("email", S(254), unique=True, nullable=False),
    C("name", S(100), nullable=False),
    C("password_hash", S, nullable=False),
    C("verified", sa.Boolean, default=False, nullable=False),
    C("mfa", S),
    C("last_otp", sa.BigInteger),
    C("demo", sa.Boolean, nullable=False, default=False),
)
businesses = table(
    "businesses",
    C("name", S(100), nullable=False),
    C("demo", sa.Boolean, default=False, nullable=False),
    C("timezone", S, nullable=False, default="Asia/Phnom_Penh"),
    C("anchor", sa.Date),
)
branches = table(
    "branches",
    fk("business_id", "businesses"),
    C("name", S, nullable=False),
    sa.UniqueConstraint("business_id", "name"),
    sa.UniqueConstraint("business_id", "id"),
)
members = table(
    "business_members",
    fk("business_id", "businesses"),
    fk("user_id", "users"),
    C("active", sa.Boolean, default=True, nullable=False),
    sa.UniqueConstraint("business_id", "user_id"),
    sa.UniqueConstraint("business_id", "id"),
)
roles = table(
    "roles",
    fk("business_id", "businesses"),
    C("name", S, nullable=False),
    sa.UniqueConstraint("business_id", "name"),
    sa.UniqueConstraint("business_id", "id"),
)
permissions = table("permissions", C("code", S, unique=True, nullable=False))
role_permissions = table(
    "role_permissions",
    fk("role_id", "roles"),
    fk("permission_id", "permissions"),
    sa.UniqueConstraint("role_id", "permission_id"),
)


def grant(name: str, resource: str, parent: str) -> sa.Table:
    return table(
        name,
        fk("business_id", "businesses"),
        C("member_id", S(36), nullable=False),
        C(resource, S(36), nullable=False),
        sa.UniqueConstraint("member_id", resource),
        sa.ForeignKeyConstraint(
            ["business_id", "member_id"],
            ["business_members.business_id", "business_members.id"],
        ),
        sa.ForeignKeyConstraint(
            ["business_id", resource], [parent + ".business_id", parent + ".id"]
        ),
    )


assignments = grant("user_roles", "role_id", "roles")
grants = grant("branch_grants", "branch_id", "branches")
tokens = table(
    "refresh_tokens",
    fk("user_id", "users"),
    C("family", S, index=True, nullable=False),
    C("refresh_hash", S, unique=True, nullable=False),
    C("access_hash", S, unique=True, nullable=False),
    C("expires", T, nullable=False),
    C("access_until", T, nullable=False),
    C("spent", sa.Boolean, default=False, nullable=False),
)
challenges = table(
    "account_challenges",
    fk("user_id", "users"),
    C("purpose", S, nullable=False),
    C("digest", S, nullable=False, unique=True),
    C("expires", T, nullable=False),
)
audit = table(
    "audit_logs",
    fk("user_id", "users"),
    C("business_id", S(36), sa.ForeignKey("businesses.id"), index=True),
    C("event", S, nullable=False),
    C("request_id", S, nullable=False),
)
identity_tables = list(db.sorted_tables)
