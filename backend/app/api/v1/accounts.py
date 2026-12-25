import base64
import secrets
import time
from datetime import UTC, datetime, timedelta
from hashlib import sha256
from pathlib import Path
from typing import Any
from uuid import uuid4

import pyotp
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from cryptography.fernet import Fernet
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import delete, func, select, update
from starlette.concurrency import run_in_threadpool

from app.models.identity import (
    assignments,
    audit,
    branches,
    businesses,
    challenges,
    grants,
    members,
    roles,
    tokens,
    users,
)
from app.services.access import DB, Tenant, User, digest, locations, rate, record, resolve
from app.services.workspace import workspace

hasher = PasswordHasher(memory_cost=32768, time_cost=3, parallelism=1)
dummy = hasher.hash(secrets.token_urlsafe(32))


async def protect(request: Request) -> None:
    if request.method in {"GET", "HEAD"}:
        return
    origin = request.headers.get("origin")
    if request.headers.get("x-insightflow") != "1" or (
        origin and origin not in request.app.state.config.web_origins.split(",")
    ):
        raise HTTPException(403)


auth = APIRouter(tags=["accounts"], dependencies=[Depends(protect)])


class Address(BaseModel):
    email: EmailStr


class Credentials(Address):
    password: str = Field(min_length=1, max_length=128)
    otp: str = Field(default="", max_length=6)


class Register(Credentials):
    password: str = Field(min_length=12, max_length=128)
    name: str = Field(min_length=1, max_length=80)


class Token(BaseModel):
    token: str = Field(min_length=24, max_length=128)


class Reset(Token):
    password: str = Field(min_length=12, max_length=128)


def secret_box(request: Request) -> Fernet:
    config = request.app.state.config
    value = config.mfa_key
    if not value and config.app_env not in {"development", "test"}:
        raise HTTPException(503)
    key = (value or config.postgres_password).get_secret_value()
    return Fernet(base64.urlsafe_b64encode(sha256(("totp:" + key).encode()).digest()))


def accepted(pw: str, hashed: str) -> bool:
    try:
        return hasher.verify(hashed, pw)
    except VerificationError:
        return False


async def issue(
    conn: DB, request: Request, uid: str, family: str | None = None
) -> JSONResponse:
    access, refresh = secrets.token_urlsafe(32), secrets.token_urlsafe(48)
    now = datetime.now(UTC)
    await conn.execute(
        tokens.insert().values(
            user_id=uid,
            family=family or str(uuid4()),
            access_hash=digest(access),
            refresh_hash=digest(refresh),
            expires=now + timedelta(days=7),
            access_until=now + timedelta(minutes=15),
        )
    )
    response = JSONResponse({"ok": True})
    for name, value, age in [("if_access", access, 900), ("if_refresh", refresh, 604800)]:
        response.set_cookie(
            name,
            value,
            max_age=age,
            httponly=True,
            samesite="strict",
            secure=request.app.state.config.app_env not in {"development", "test"},
            path="/api/v1",
        )
    return response


@auth.post("/auth/login")
async def login(body: Credentials, request: Request, conn: DB) -> Response:
    email = body.email.lower()
    await rate(request, "login:" + email, 10)
    await rate(request, "logins", 100)
    row = (await conn.execute(select(users).where(users.c.email == email))).mappings().first()
    valid = await run_in_threadpool(
        accepted, body.password, row.password_hash if row else dummy
    )
    if not row or not valid or row.demo or not row.verified:
        raise HTTPException(401)
    if row.mfa:
        if not body.otp:
            return JSONResponse({"otp_required": True})
        seed = secret_box(request).decrypt(row.mfa).decode()
        counter = int(time.time()) // 30
        if not pyotp.TOTP(seed).verify(body.otp):
            raise HTTPException(401)
        changed = await conn.scalar(
            update(users)
            .where(users.c.id == row.id, func.coalesce(users.c.last_otp, 0) < counter)
            .values(last_otp=counter)
            .returning(users.c.id)
        )
        if not changed:
            raise HTTPException(401)
    await record(conn, request, row.id, "login")
    return await issue(conn, request, row.id)


@auth.post("/auth/demo")
async def demo(request: Request, conn: DB) -> Response:
    if request.app.state.config.app_env != "development":
        raise HTTPException(404)
    await rate(request, "demo", 60)
    uid = await conn.scalar(select(users.c.id).where(users.c.demo, users.c.verified))
    if not uid:
        raise HTTPException(503)
    await record(conn, request, uid, "demo.login")
    return await issue(conn, request, uid)


@auth.post("/auth/refresh")
async def rotate(request: Request, conn: DB) -> Response:
    old = (
        await conn.execute(
            select(tokens)
            .where(
                tokens.c.refresh_hash == digest(request.cookies.get("if_refresh", "")),
                tokens.c.expires > func.now(),
            )
            .with_for_update()
        )
    ).first()
    if not old:
        raise HTTPException(401)
    if old.spent:
        await conn.execute(delete(tokens).where(tokens.c.family == old.family))
        await record(conn, request, old.user_id, "refresh.replay")
        return JSONResponse(
            {
                "error": {"code": "unauthorized", "message": "Session revoked"},
                "request_id": request.state.request_id,
            },
            status_code=401,
        )
    await conn.execute(update(tokens).where(tokens.c.id == old.id).values(spent=True))
    return await issue(conn, request, old.user_id, old.family)


@auth.post("/auth/logout")
async def logout(request: Request, conn: DB) -> Response:
    row = (
        await conn.execute(
            select(tokens).where(
                tokens.c.refresh_hash == digest(request.cookies.get("if_refresh", ""))
            )
        )
    ).first()
    if row:
        await conn.execute(delete(tokens).where(tokens.c.family == row.family))
        await record(conn, request, row.user_id, "logout")
    result = Response(status_code=204)
    for name in ("if_access", "if_refresh"):
        result.delete_cookie(name, path="/api/v1")
    return result


async def challenge(conn: DB, uid: str, email: str, purpose: str, request: Request) -> None:
    if request.app.state.config.app_env not in {"development", "test"}:
        raise HTTPException(503)
    raw = secrets.token_urlsafe(32)
    await conn.execute(
        delete(challenges).where(challenges.c.user_id == uid, challenges.c.purpose == purpose)
    )
    await conn.execute(
        challenges.insert().values(
            user_id=uid,
            digest=digest(raw),
            purpose=purpose,
            expires=datetime.now(UTC) + timedelta(minutes=20),
        )
    )
    # Local-only mailbox. Never return recovery secrets via the API.
    await run_in_threadpool(
        write_mail, Path(request.app.state.config.mail_dir), purpose, email, raw
    )


def write_mail(directory: Path, purpose: str, email: str, raw: str) -> None:
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    file = directory / (purpose + "-" + digest(email))
    file.write_text(raw, encoding="utf-8")
    file.chmod(0o600)


async def consume(conn: DB, raw: str, purpose: str) -> str:
    uid = await conn.scalar(
        delete(challenges)
        .where(
            challenges.c.digest == digest(raw),
            challenges.c.purpose == purpose,
            challenges.c.expires > func.now(),
        )
        .returning(challenges.c.user_id)
    )
    if not uid:
        raise HTTPException(422)
    return str(uid)


@auth.post("/auth/register", status_code=202)
async def register(body: Register, request: Request, conn: DB) -> dict[str, bool]:
    email = body.email.lower()
    await rate(request, "register:" + email, 4)
    await rate(request, "signup", 20)
    if not await conn.scalar(select(users.c.id).where(users.c.email == email)):
        uid = str(uuid4())
        password = await run_in_threadpool(hasher.hash, body.password)
        await conn.execute(
            users.insert().values(id=uid, email=email, password_hash=password, name=body.name)
        )
        await challenge(conn, uid, email, "verify", request)
    return {"accepted": True}


@auth.post("/auth/verify-email")
async def verify(body: Token, request: Request, conn: DB) -> Response:
    uid = await consume(conn, body.token, "verify")
    await conn.execute(update(users).where(users.c.id == uid).values(verified=True))
    bid = await workspace(conn, uid, "My business", ["Main"])
    await record(conn, request, uid, "email.verified", bid)
    return await issue(conn, request, uid)


@auth.post("/auth/forgot-password", status_code=202)
async def forgot(body: Address, request: Request, conn: DB) -> dict[str, bool]:
    email = body.email.lower()
    await rate(request, "forgot:" + email, 4)
    row = (
        await conn.execute(select(users).where(users.c.email == email, ~users.c.demo))
    ).first()
    if row:
        await challenge(conn, row.id, email, "reset" if row.verified else "verify", request)
    return {"accepted": True}


@auth.post("/auth/reset-password")
async def reset(body: Reset, request: Request, conn: DB) -> dict[str, bool]:
    uid = await consume(conn, body.token, "reset")
    password = await run_in_threadpool(hasher.hash, body.password)
    await conn.execute(update(users).where(users.c.id == uid).values(password_hash=password))
    await conn.execute(delete(tokens).where(tokens.c.user_id == uid))
    await record(conn, request, uid, "password.reset")
    return {"ok": True}


class Factor(BaseModel):
    password: str = Field(min_length=1, max_length=128)
    otp: str = Field(default="", max_length=6)


@auth.post("/auth/mfa")
async def factor(body: Factor, user: User, conn: DB, request: Request) -> dict[str, str]:
    uid = user["id"]
    await rate(request, "factor:" + uid, 8)
    if user["demo"] or not await run_in_threadpool(
        accepted, body.password, user["password_hash"]
    ):
        raise HTTPException(403)
    box = secret_box(request)
    cache = request.app.state.probes.cache
    key = "mfa:" + user["family"]
    if not user["mfa"] and not body.otp:
        seed = pyotp.random_base32()
        await cache.set(key, box.encrypt(seed.encode()), ex=300)
        return {"secret": seed}
    encrypted = user["mfa"] or await cache.get(key)
    if not encrypted or not pyotp.TOTP(box.decrypt(encrypted).decode()).verify(body.otp):
        raise HTTPException(422)
    value = None if user["mfa"] else encrypted.decode()
    await conn.execute(update(users).where(users.c.id == uid).values(mfa=value, last_otp=None))
    await conn.execute(
        delete(tokens).where(tokens.c.user_id == uid, tokens.c.family != user["family"])
    )
    await cache.delete(key)
    await record(conn, request, uid, "mfa.changed")
    return {"state": "enabled" if value else "disabled"}


@auth.get("/businesses")
async def profile(conn: DB, user: User, request: Request) -> dict[str, Any]:
    rows = await conn.execute(
        select(businesses)
        .join(members)
        .where(members.c.user_id == user["id"], members.c.active)
    )
    items = []
    for row in rows:
        s = await resolve(conn, user["id"], row.id)
        if not s.branches or "read" not in s.rights:
            continue
        role = await conn.scalar(
            select(roles.c.name)
            .join(assignments, roles.c.id == assignments.c.role_id)
            .where(assignments.c.member_id == s.member)
        )
        items.append(
            dict(
                id=row.id,
                name=row.name,
                role=role,
                rights=sorted(s.rights),
                branches=await locations(conn, s),
                anchor=row.anchor,
            )
        )
    cfg = request.app.state.config
    return dict(
        name=user["name"],
        email=user["email"],
        mfa=bool(user["mfa"]),
        demo=user["demo"],
        businesses=items,
        provider="OpenAI" if cfg.openai_api_key and cfg.openai_model else "Mock",
    )


@auth.get("/branches")
async def branch_list(conn: DB, scope: Tenant) -> list[dict[str, Any]]:
    return await locations(conn, scope)


@auth.get("/users")
async def team(conn: DB, scope: Tenant) -> list[dict[str, Any]]:
    scope.require("admin")
    rows = await conn.execute(
        select(users.c.name, users.c.email, roles.c.name.label("role"), members.c.active)
        .select_from(members)
        .join(users)
        .join(assignments, assignments.c.member_id == members.c.id)
        .join(roles, roles.c.id == assignments.c.role_id)
        .where(members.c.business_id == scope.business)
    )
    return [dict(r) for r in rows.mappings()]


@auth.get("/audit-logs")
async def history(conn: DB, scope: Tenant) -> list[dict[str, Any]]:
    scope.require("admin")
    rows = await conn.execute(
        select(audit.c.event, audit.c.created_at, audit.c.request_id)
        .where(
            (audit.c.business_id == scope.business)
            | ((audit.c.user_id == scope.user) & audit.c.business_id.is_(None))
        )
        .order_by(audit.c.created_at.desc())
        .limit(50)
    )
    return [dict(r) for r in rows.mappings()]


class Label(BaseModel):
    name: str = Field(min_length=1, max_length=80, pattern=r".*\S.*")


@auth.post("/businesses")
async def create_business(body: Label, user: User, conn: DB, request: Request) -> str:
    if user["demo"]:
        raise HTTPException(403)
    bid = await workspace(conn, user["id"], body.name, ["Main"])
    await record(conn, request, user["id"], "business.created", bid)
    return bid


@auth.post("/branches")
async def create_branch(body: Label, scope: Tenant, conn: DB, request: Request) -> str:
    scope.require("admin")
    if scope.demo:
        raise HTTPException(403)
    bid = str(uuid4())
    await conn.execute(
        branches.insert().values(id=bid, business_id=scope.business, name=body.name)
    )
    await conn.execute(
        grants.insert().values(
            member_id=scope.member, business_id=scope.business, branch_id=bid
        )
    )
    await record(conn, request, scope.user, "branch.created", scope.business)
    return bid


class Assignment(Address):
    role: str
    branch_ids: list[str] = Field(min_length=1, max_length=100)
    active: bool = True


@auth.put("/members")
async def assign(
    body: Assignment, scope: Tenant, conn: DB, request: Request
) -> dict[str, bool]:
    scope.require("admin")
    if scope.demo or not set(body.branch_ids) <= set(scope.branches):
        raise HTTPException(403)
    uid = await conn.scalar(
        select(users.c.id).where(
            users.c.email == body.email.lower(), users.c.verified, ~users.c.demo
        )
    )
    rid = await conn.scalar(
        select(roles.c.id).where(
            roles.c.business_id == scope.business,
            roles.c.name == body.role,
            roles.c.name.not_in(["Super Admin", "Business Owner"]),
        )
    )
    if not uid or uid == scope.user or not rid:
        raise HTTPException(422)
    mid = await conn.scalar(
        select(members.c.id).where(
            members.c.business_id == scope.business, members.c.user_id == uid
        )
    )
    if not mid:
        mid = str(uuid4())
        await conn.execute(
            members.insert().values(id=mid, user_id=uid, business_id=scope.business)
        )
    await conn.execute(update(members).where(members.c.id == mid).values(active=body.active))
    await conn.execute(delete(assignments).where(assignments.c.member_id == mid))
    await conn.execute(delete(grants).where(grants.c.member_id == mid))
    await conn.execute(
        assignments.insert().values(member_id=mid, role_id=rid, business_id=scope.business)
    )
    await conn.execute(
        grants.insert(),
        [
            dict(member_id=mid, business_id=scope.business, branch_id=b)
            for b in set(body.branch_ids)
        ],
    )
    await record(conn, request, scope.user, "membership.updated", scope.business)
    return {"ok": True}
