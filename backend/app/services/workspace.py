from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncConnection

from app.models.identity import (
    assignments,
    branches,
    businesses,
    grants,
    members,
    permissions,
    role_permissions,
    roles,
)

FULL = {"read", "details", "ai", "customers", "export", "admin"}
DEFAULTS = {
    "Super Admin": FULL,
    "Business Owner": FULL,
    "Manager": FULL - {"admin"},
    "Accountant": FULL - {"admin", "customers"},
    "Analyst": {"read", "ai", "details"},
    "Viewer": {"read"},
}


async def workspace(
    conn: AsyncConnection, uid: str, name: str, locations: list[str], demo: bool = False
) -> str:
    bid = str(uuid4())
    await conn.execute(businesses.insert().values(id=bid, name=name, demo=demo))
    mid = str(uuid4())
    await conn.execute(members.insert().values(id=mid, business_id=bid, user_id=uid))
    for label in locations:
        branch = str(uuid4())
        await conn.execute(branches.insert().values(id=branch, name=label, business_id=bid))
        await conn.execute(
            grants.insert().values(member_id=mid, business_id=bid, branch_id=branch)
        )
    for code in sorted(FULL):
        if not await conn.scalar(select(permissions.c.id).where(permissions.c.code == code)):
            await conn.execute(permissions.insert().values(id=code, code=code))
    for role, codes in DEFAULTS.items():
        rid = str(uuid4())
        await conn.execute(roles.insert().values(id=rid, name=role, business_id=bid))
        await conn.execute(
            role_permissions.insert(), [dict(role_id=rid, permission_id=c) for c in codes]
        )
        if role == "Business Owner":
            await conn.execute(
                assignments.insert().values(business_id=bid, member_id=mid, role_id=rid)
            )
    return bid
