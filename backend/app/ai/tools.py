"""Deterministic, localized explanations with numeric references from the ledger."""

import re
from collections import defaultdict
from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Any, Literal
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncConnection

from app.analytics.engine import Filters, summary
from app.models.identity import businesses
from app.schemas.chat import Chart, Dataset, Plan
from app.services.access import Scope


def language(text: str, requested: str) -> Literal["km", "en"]:
    if requested == "km" or (requested == "auto" and re.search("[ក-៿]", text)):
        return "km"
    return "en"


def window(filters: Filters, period: str, today: date) -> Filters:
    filters.days()
    day = timedelta(days=1)
    start = end = today
    if period == "selected":
        return filters
    if period == "yesterday":
        start = end = today - day
    if period == "week":
        start = today - 6 * day
    if period == "thirty":
        start = today - 29 * day
    if period == "month":
        start = today.replace(day=1)
    if period == "previous_month":
        end = today.replace(day=1) - day
        start = end.replace(day=1)
    if period == "year":
        start = today.replace(month=1, day=1)
    if period == "twelve_months":
        month = today.year * 12 + today.month - 1 - 11
        start = date(month // 12, month % 12 + 1, 1)
    return filters.model_copy(update={"start": start, "end": end})


async def run(conn: AsyncConnection, s: Scope, q: Filters, plan: Plan) -> dict[str, Any]:
    s.require("ai")
    s.allowed(q.branch)
    if plan.tool == "get_customer_summary":
        s.require("customers")
    anchor = await conn.scalar(select(businesses.c.anchor).where(businesses.c.id == s.business))
    q = window(q, plan.period, anchor or datetime.now(ZoneInfo(s.timezone)).date())

    def t(en: str, km: str) -> str:
        return km if q.lang == "km" else en

    def fmt(value: float | None) -> str:
        if value is None:
            return t("Unavailable", "មិនមានទិន្នន័យ")
        return f"{value:,.2f} USD" if q.currency == "USD" else f"{value:,.0f} KHR"

    def answer(text: str, chart: Chart | None = None) -> dict[str, Any]:
        return {
            "text": text,
            "chart": chart.model_dump() if chart else None,
            "start": str(q.start),
            "end": str(q.end),
            "language": q.lang,
            "tool": plan.tool,
        }

    if plan.tool == "unsupported":
        return answer(
            t(
                "Ask about sales, profit, branches, customers or stock.",
                "សូមសួរអំពីការលក់ ចំណេញ សាខា អតិថិជន ឬស្តុក។",
            )
        )
    if plan.tool == "forecast_sales":
        return answer(
            t(
                "Forecasts are not enabled. The dashboard compares past sales with a trailing average.",
                "មិនទាន់មានមុខងារព្យាករណ៍ទេ។ ផ្ទាំងទិន្នន័យប្រៀបធៀបការលក់ពីមុននឹងមធ្យមភាគ។",
            )
        )
    data = await summary(conn, s, q)
    if data["empty"]:
        return answer(
            t(
                "No verified coverage for this period. Try a shorter range.",
                "មិនមានទិន្នន័យគ្រប់គ្រាន់សម្រាប់រយៈពេលនេះ។ សូមជ្រើសរើសរយៈពេលខ្លីជាងនេះ។",
            )
        )
    metrics = data["metrics"]
    revenue = t("Revenue", "ចំណូល")
    profit = t("Net profit", "ចំណេញសុទ្ធ")

    def result(
        title: str, labels: list[str], series: list[Dataset], text: str, monetary: bool = True
    ) -> dict[str, Any]:
        if not labels:
            return answer(text)
        return answer(
            text,
            Chart(
                title=title,
                chart_type=plan.chart_type,
                labels=labels,
                datasets=series,
                summary=text,
                currency=q.currency if monetary else None,
                start=str(q.start),
                end=str(q.end),
            ),
        )

    if plan.tool == "get_inventory_status":
        rows = [x for x in data["stock"] if x["status"] != "healthy"][: plan.limit]
        if not rows:
            return answer(
                t("No low stock found in the selected scope.", "មិនមានទំនិញជិតអស់ស្តុកទេ។")
                if data["stock"]
                else t("Stock data unavailable.", "ខ្វះទិន្នន័យស្តុក។")
            )
        top = rows[0]
        text = t(
            f"{top['name']} at {top['branch']} has **{top['count']}** units left. Check incoming orders before replenishing.",
            f"{top['name']} នៅ {top['branch']} នៅសល់ **{top['count']}** ឯកតា។ ពិនិត្យទំនិញកំពុងដឹកមកមុននឹងបញ្ជាទិញ។",
        )
        return result(
            t("Low stock", "ទំនិញជិតអស់ស្តុក"),
            [x["name"] + " · " + x["branch"] for x in rows],
            [
                Dataset(label=t("On hand", "នៅសល់"), data=[x["count"] for x in rows]),
                Dataset(
                    label=t("Reorder point", "កម្រិតបញ្ជាទិញ"), data=[x["threshold"] for x in rows]
                ),
            ],
            text,
            False,
        )
    group = {
        "get_top_products": "product",
        "get_branch_performance": "branch",
        "get_customer_summary": "customer",
    }.get(plan.tool)
    if group is None and plan.metric in {"category", "payment"}:
        group = plan.metric
    if group:
        points = data[group]
        unit = group == "product"
        if unit:
            points = sorted(points, key=lambda r: r["units"], reverse=True)
        points = points[: plan.limit]
        if not points:
            return answer(t("No matching transactions.", "គ្មានប្រតិបត្តិការត្រូវគ្នា។"))
        field = "units" if unit else "value"
        name = points[0]["name"]
        leader = (
            (str(points[0]["units"]) + t(" units", " ឯកតា"))
            if unit
            else fmt(points[0]["value"])
        )
        text = t(
            f"The highest value is **{leader}** for {name}.",
            f"{name} ឈរលេខមួយ ដោយមាន **{leader}**។",
        )
        title = {
            "product": t("Top products", "ផលិតផលលក់ដាច់"),
            "branch": t("Sales by branch", "ការលក់តាមសាខា"),
            "customer": t("Top customers", "អតិថិជនទិញច្រើន"),
            "category": t("Categories", "ប្រភេទទំនិញ"),
            "payment": t("Payment methods", "វិធីទូទាត់"),
        }[group]
        return result(
            title,
            [p["name"] for p in points],
            [
                Dataset(
                    label=t("Units", "ឯកតា") if unit else revenue,
                    data=[p[field] for p in points],
                )
            ],
            text,
            not unit,
        )
    names = {
        "revenue": revenue,
        "profit": profit,
        "expenses": t("Expenses", "ចំណាយ"),
        "orders": t("Orders", "វិក្កយបត្រ"),
        "customers": t("New customers", "អតិថិជនថ្មី"),
    }
    metric = "profit" if plan.tool == "get_profit_summary" else plan.metric
    key = metric if metric in names else "revenue"
    title = names[key]
    monetary = key not in {"orders", "customers"}
    net = metrics[key]["value"]
    if key == "customers" and plan.tool == "compare_sales_periods":
        title = t("Customers", "អតិថិជន")
    elif key == "customers":
        net = sum(x["customers"] for x in data["series"])
    if net is None:
        return answer(
            t(
                "Profit or expenses unavailable because costs or expenses are incomplete.",
                "មិនអាចគណនាបាន ព្រោះខ្វះថ្លៃដើម ឬទិន្នន័យចំណាយ។",
            )
        )
    text = f"{title} **{fmt(net) if monetary else net}**"
    if plan.tool == "generate_report":
        text = "  \n".join(
            f"{names[k]} **{fmt(metrics[k]['value'])}**"
            for k in ("revenue", "expenses", "profit")
        )
        if metrics["profit"]["value"] is None:
            text += " " + t("Incomplete costs.", "ខ្វះទិន្នន័យថ្លៃដើម ឬចំណាយ។")
    if plan.tool == "compare_sales_periods":
        previous = metrics[key]["previous"]
        prior = f"{data['previous_start']} – {data['previous_end']}"
        change = metrics[key]["delta"]
        if plan.period == "month":
            previous_q = window(q, "previous_month", q.end)
            other = await summary(conn, s, previous_q)
            previous = other.get("metrics", {}).get(key, {}).get("value")
            prior = f"{previous_q.start} – {previous_q.end}"
            change = (
                round(
                    (Decimal(str(net)) - Decimal(str(previous)))
                    * 100
                    / abs(Decimal(str(previous))),
                    1,
                )
                if previous
                else None
            )
        if previous is None:
            return answer(text + t(". No complete prior period.", "។ ខ្វះទិន្នន័យគ្រាមុន។"))
        text += f" · {prior} **{fmt(previous) if monetary else previous}**"
        if change is not None:
            text += f" ({change:+}%)"
        if plan.explanation == "review":
            text += "  \n" + t(
                "Compare order volume and discounts. The change alone cannot establish a cause.",
                "សូមប្រៀបធៀបចំនួនវិក្កយបត្រ និងការបញ្ចុះតម្លៃ។ ការប្រែប្រួលនេះមិនបញ្ជាក់មូលហេតុទេ។",
            )
        return result(
            title,
            [prior, f"{q.start} – {q.end}"],
            [Dataset(label=title, data=[previous, net])],
            text,
            monetary,
        )
    labels = [x["day"] for x in data["series"]]
    sets = []
    for name in (
        [key, "profit"] if key == "revenue" and plan.tool == "generate_report" else [key]
    ):
        numbers = [x[name] for x in data["series"]]
        if plan.period == "twelve_months":
            totals: defaultdict[str, Decimal] = defaultdict(Decimal)
            for x in data["series"]:
                if x[name] is None:
                    return answer(text)
                totals[x["day"][:7]] += Decimal(str(x[name]))
            labels = list(totals)
            numbers = [float(v) for v in totals.values()]
        sets.append(Dataset(label=names[name], data=numbers))
    return result(title, labels, sets, text, monetary)
