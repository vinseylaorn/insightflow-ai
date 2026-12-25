import asyncio
import json
import re
from collections.abc import AsyncIterator
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import StreamingResponse
from pydantic import Field
from sqlalchemy import delete, select, update

from app.ai.provider import LocalDemo, OpenAIProvider, Provider
from app.ai.tools import language, run
from app.analytics.engine import Filters
from app.api.v1.accounts import protect
from app.models.assistant import messages, threads, usage, widgets
from app.schemas.chat import Ask, Kind, Plan, Strict
from app.services.access import DB, Tenant, User, digest, rate, record, resolve

assistant = APIRouter(tags=["assistant"], dependencies=[Depends(protect)])


def fingerprint(scope: Tenant) -> str:
    return digest(json.dumps([scope.business, scope.branches, sorted(scope.rights)]))


def owner(scope: Tenant, user: User, widget: bool = False) -> Any:
    scope.require("ai")
    table = widgets if widget else threads
    return (
        (table.c.member_id == scope.member)
        & (table.c.scope == fingerprint(scope))
        & (table.c.session_key == (user["family"] if scope.demo else ""))
    )


def identity(scope: Tenant, user: User) -> dict[str, str]:
    return dict(
        member_id=scope.member,
        scope=fingerprint(scope),
        session_key=user["family"] if scope.demo else "",
    )


async def thread(conn: DB, scope: Tenant, user: User, key: str) -> None:
    if not await conn.scalar(
        select(threads.c.id).where(owner(scope, user), threads.c.id == key)
    ):
        raise HTTPException(404)


@assistant.get("/ai/conversations")
async def conversations(conn: DB, scope: Tenant, user: User) -> list[dict[str, Any]]:
    rows = await conn.execute(
        select(threads.c.id, threads.c.title)
        .where(owner(scope, user))
        .order_by(threads.c.updated_at.desc())
        .limit(100)
    )
    return [dict(r) for r in rows.mappings()]


@assistant.get("/ai/conversations/{key}")
async def turns(key: str, conn: DB, scope: Tenant, user: User) -> list[dict[str, Any]]:
    await thread(conn, scope, user, key)
    rows = await conn.execute(
        select(messages.c.id, messages.c.question, messages.c.answer, messages.c.filters)
        .where(messages.c.conversation_id == key)
        .order_by(messages.c.created_at.desc())
        .limit(100)
    )
    return [dict(r) for r in rows.mappings()][::-1]


class Rename(Strict):
    title: str = Field(min_length=1, max_length=95, pattern=r".*\S.*")


@assistant.patch("/ai/conversations/{key}")
async def rename(
    key: str, body: Rename, conn: DB, scope: Tenant, user: User
) -> dict[str, bool]:
    await thread(conn, scope, user, key)
    await conn.execute(update(threads).where(threads.c.id == key).values(title=body.title))
    return {"ok": True}


@assistant.delete("/ai/conversations/{key}")
async def remove(key: str, conn: DB, scope: Tenant, user: User) -> Response:
    await thread(conn, scope, user, key)
    await conn.execute(delete(messages).where(messages.c.conversation_id == key))
    await conn.execute(delete(threads).where(threads.c.id == key))
    return Response(status_code=204)


def sanitized(text: str) -> str:
    text = re.sub(r"\b\S+@\S+\b|(?:\+?\d[\s()-]*){8,}", "[private]", text)
    return re.sub(r"(?i)(?:sk-|bearer\s+|password\s*=)\S+", "[private]", text)


@assistant.post("/ai/chat", response_class=StreamingResponse)
@assistant.post("/ai/charts", response_class=StreamingResponse)
async def chat(
    body: Ask, request: Request, scope: Tenant, user: User, conn: DB
) -> StreamingResponse:
    scope.require("ai")
    scope.allowed(body.filters.branch)
    body.filters.days()
    await rate(request, "chat:" + scope.member, 30)
    key = body.conversation_id or str(uuid4())
    if body.conversation_id:
        await thread(conn, scope, user, key)
    cfg = request.app.state.config
    provider: Provider
    if cfg.openai_api_key and cfg.openai_model:
        await rate(request, "daily:" + scope.business, 100, 86400)
        provider = OpenAIProvider(cfg)
    elif cfg.app_env in {"development", "test"}:
        provider = LocalDemo()
    else:
        raise HTTPException(503)
    question = body.question
    if body.conversation_id and re.search(
        r"(?i)what about|how about|and (today|yesterday)|ចុះ|វិញ", question
    ):
        previous = await conn.scalar(
            select(messages.c.answer)
            .where(messages.c.conversation_id == key)
            .order_by(messages.c.created_at.desc())
            .limit(1)
        )
        if previous:
            earlier = Plan.model_validate(previous["plan"])
            hints = {
                "get_inventory_status": "stock",
                "get_top_products": "products",
                "get_customer_summary": "customers",
                "get_branch_performance": "branches",
            }
            hint = hints.get(earlier.tool, earlier.metric)
            if not re.search(r"(?i)sales|profit|stock|customer|លក់|ចំណេញ|ស្តុក|អតិថិជន", question):
                question += " " + hint
    selected = await provider.select(sanitized(question))
    plan = selected.plan
    current = await resolve(conn, scope.user, scope.business)
    if fingerprint(current) != fingerprint(scope):
        raise HTTPException(403)
    localized = body.filters.model_copy(update={"lang": language(body.question, body.language)})
    # Currency requests select a single original-currency ledger. Never convert.
    usd = bool(re.search(r"(?i)\bUSD\b|ដុល្លារ", body.question))
    khr = bool(re.search(r"(?i)\bKHR\b|រៀល", body.question))
    if khr and usd:
        raise HTTPException(422)
    if khr or usd:
        localized = localized.model_copy(update={"currency": "KHR" if khr else "USD"})
    result = await run(conn, current, localized, plan)
    result.update(provider=selected.provider, plan=plan.model_dump())
    mid = str(uuid4())
    if not body.conversation_id:
        await conn.execute(
            threads.insert().values(id=key, title=body.question[:72], **identity(scope, user))
        )
    else:
        await conn.execute(
            update(threads).where(threads.c.id == key).values(updated_at=datetime.now(UTC))
        )
    filters = localized.model_dump(mode="json")
    await conn.execute(
        messages.insert().values(
            id=mid,
            conversation_id=key,
            question=body.question,
            answer=result,
            filters=filters,
            sensitive=plan.tool == "get_customer_summary",
        )
    )
    cost = None
    if cfg.input_price is not None and cfg.output_price is not None:
        cost = (
            Decimal(str(cfg.input_price)) * selected.inputs
            + Decimal(str(cfg.output_price)) * selected.outputs
        ) / 1000000
    await conn.execute(
        usage.insert().values(
            member_id=scope.member,
            provider=selected.provider,
            model=selected.model,
            input_tokens=selected.inputs,
            output_tokens=selected.outputs,
            estimated_cost=cost if selected.provider == "OpenAI" else 0,
        )
    )
    await record(conn, request, scope.user, "ai." + plan.tool, scope.business)

    async def stream() -> AsyncIterator[str]:
        for chunk in re.findall(r".{1,14}", result["text"], flags=re.DOTALL):
            yield json.dumps({"delta": chunk}) + "\n"
            await asyncio.sleep(0.018)
        yield (
            json.dumps(
                {
                    "conversation_id": key,
                    "turn": dict(
                        id=mid, question=body.question, answer=result, filters=filters
                    ),
                }
            )
            + "\n"
        )

    return StreamingResponse(
        stream(), media_type="application/x-ndjson", headers={"X-Accel-Buffering": "no"}
    )


async def lookup(conn: DB, scope: Tenant, user: User, mid: str) -> dict[str, Any]:
    row = (
        await conn.execute(
            select(messages.c.answer)
            .join(threads)
            .where(messages.c.id == mid, owner(scope, user))
        )
    ).first()
    if not row or not row.answer.get("chart"):
        raise HTTPException(404)
    return dict(row.answer)


@assistant.get("/ai/messages/{mid}/export")
async def export(
    mid: str, conn: DB, scope: Tenant, user: User, request: Request
) -> dict[str, Any]:
    scope.require("export")
    data = await lookup(conn, scope, user, mid)
    await record(conn, request, scope.user, "export.chart", scope.business)
    return dict(data["chart"])


class Pin(Strict):
    message_id: str
    chart_type: Kind


@assistant.post("/dashboard/widgets")
async def pin(body: Pin, conn: DB, scope: Tenant, user: User) -> dict[str, bool]:
    data = await lookup(conn, scope, user, body.message_id)
    plans = list(await conn.scalars(select(widgets.c.plan).where(owner(scope, user, True))))
    plan = {**data["plan"], "chart_type": body.chart_type, "period": "selected"}
    if plan in plans:
        return {"ok": True}
    if len(plans) >= 6:
        raise HTTPException(409)
    await conn.execute(
        widgets.insert().values(
            **identity(scope, user), plan=plan, title=data["chart"]["title"]
        )
    )
    return {"ok": True}


@assistant.post("/dashboard/widgets/results")
async def saved(body: Filters, conn: DB, scope: Tenant, user: User) -> list[dict[str, Any]]:
    rows = await conn.execute(
        select(widgets.c.id, widgets.c.plan, widgets.c.title)
        .where(owner(scope, user, True))
        .limit(6)
    )
    results = []
    for row in rows:
        data = await run(conn, scope, body, Plan.model_validate(row.plan))
        results.append(dict(id=row.id, title=row.title, chart=data["chart"]))
    return results


@assistant.delete("/dashboard/widgets/{key}")
async def unpin(key: str, conn: DB, scope: Tenant, user: User) -> Response:
    await conn.execute(delete(widgets).where(owner(scope, user, True), widgets.c.id == key))
    return Response(status_code=204)
