from collections.abc import AsyncIterator
from dataclasses import dataclass
from hashlib import sha256
from typing import Annotated, Any

from fastapi import Depends, HTTPException, Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncConnection

from app.models.identity import (
    assignments,
    audit,
    branches,
    businesses,
    grants,
    members,
    permissions,
    role_permissions,
    roles,
    tokens,
    users,
)


def digest(value: str) -> str:
    return sha256(value.encode()).hexdigest()


async def connection(request: Request) -> AsyncIterator[AsyncConnection]:
    async with request.app.state.probes.engine.begin() as conn:
        yield conn


DB = Annotated[AsyncConnection, Depends(connection, scope="function")]


async def record(
    conn: AsyncConnection, request: Request, uid: str, event: str, business: str | None = None
) -> None:
    await conn.execute(
        audit.insert().values(
            user_id=uid, event=event, request_id=request.state.request_id, business_id=business
        )
    )


async def rate(request: Request, bucket: str, limit: int, seconds: int = 60) -> None:
    cache = request.app.state.probes.cache
    key = "quota:" + digest(bucket)
    try:
        count = await cache.incr(key)
        if count == 1:
            await cache.expire(key, seconds)
    except Exception as exc:
        raise HTTPException(503) from exc
    if count > limit:
        raise HTTPException(429, headers={"Retry-After": str(seconds)})


async def principal(request: Request, conn: DB) -> dict[str, Any]:
    user = (
        (
            await conn.execute(
                select(users, tokens.c.family)
                .join(tokens)
                .where(
                    tokens.c.access_hash == digest(request.cookies.get("if_access", "")),
                    tokens.c.access_until > func.now(),
                    tokens.c.spent.is_(False),
                    users.c.verified.is_(True),
                )
            )
        )
        .mappings()
        .first()
    )
    if not user or (user.demo and request.app.state.config.app_env != "development"):
        raise HTTPException(401)
    return dict(user)


User = Annotated[dict[str, Any], Depends(principal)]


@dataclass(frozen=True)
class Scope:
    user: str
    business: str
    member: str
    branches: tuple[str, ...]
    rights: frozenset[str]
    timezone: str
    demo: bool

    def require(self, code: str) -> None:
        if code not in self.rights:
            raise HTTPException(403)

    def allowed(self, branch: str | None) -> tuple[str, ...]:
        if not self.branches or (branch and branch not in self.branches):
            raise HTTPException(403)
        return (branch,) if branch else self.branches


async def resolve(conn: AsyncConnection, uid: str, bid: str) -> Scope:
    member = (
        await conn.execute(
            select(members.c.id, businesses.c.timezone, businesses.c.demo)
            .join(businesses)
            .where(members.c.user_id == uid, members.c.business_id == bid, members.c.active)
        )
    ).first()
    if not member:
        raise HTTPException(403)
    access = await conn.scalars(
        select(permissions.c.code)
        .select_from(assignments)
        .join(roles, roles.c.id == assignments.c.role_id)
        .join(role_permissions)
        .join(permissions)
        .where(assignments.c.member_id == member.id, roles.c.business_id == bid)
    )
    locations = await conn.scalars(
        select(grants.c.branch_id)
        .where(grants.c.member_id == member.id, grants.c.business_id == bid)
        .order_by(grants.c.branch_id)
    )
    return Scope(
        uid, bid, member.id, tuple(locations), frozenset(access), member.timezone, member.demo
    )


async def scoped(request: Request, user: User, conn: DB) -> Scope:
    scope = await resolve(conn, user["id"], request.headers.get("x-business-id", ""))
    scope.allowed(None)
    scope.require("read")
    return scope


Tenant = Annotated[Scope, Depends(scoped)]


async def locations(conn: AsyncConnection, scope: Scope) -> list[dict[str, Any]]:
    rows = await conn.execute(
        select(branches.c.id, branches.c.name)
        .where(branches.c.business_id == scope.business, branches.c.id.in_(scope.branches))
        .order_by(branches.c.created_at, branches.c.name)
    )
    return [dict(row) for row in rows.mappings()]
