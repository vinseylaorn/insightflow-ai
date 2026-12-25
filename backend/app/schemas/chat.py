from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, FiniteFloat, model_validator

from app.analytics.engine import Filters

Kind = Literal[
    "line", "bar", "horizontal_bar", "area", "pie", "donut", "scatter", "heatmap", "stacked_bar"
]
Tool = Literal[
    "get_sales_summary",
    "get_profit_summary",
    "get_top_products",
    "get_inventory_status",
    "get_customer_summary",
    "compare_sales_periods",
    "get_branch_performance",
    "generate_chart",
    "generate_report",
    "forecast_sales",
    "unsupported",
]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Plan(Strict):
    tool: Tool
    period: Literal[
        "selected",
        "today",
        "yesterday",
        "week",
        "month",
        "previous_month",
        "year",
        "thirty",
        "twelve_months",
    ]
    chart_type: Kind
    metric: Literal[
        "revenue", "profit", "expenses", "orders", "category", "payment", "customers"
    ]
    explanation: Literal["summary", "comparison", "review", "replenish"]
    limit: int = Field(ge=1, le=50)


class Ask(Strict):
    question: str = Field(min_length=1, max_length=700, pattern=r".*\S.*")
    filters: Filters
    conversation_id: str | None = None
    language: Literal["auto", "en", "km"] = "auto"


class Dataset(Strict):
    label: str = Field(max_length=150)
    data: list[FiniteFloat | None] = Field(max_length=366)


class Chart(Strict):
    type: Literal["chart"] = "chart"
    title: str = Field(max_length=140)
    chart_type: Kind
    currency: Literal["USD", "KHR"] | None
    labels: list[str] = Field(min_length=1, max_length=366)
    datasets: list[Dataset] = Field(min_length=1, max_length=4)
    summary: str
    start: str
    end: str

    @model_validator(mode="after")
    def aligned(self) -> "Chart":
        if any(len(d.data) != len(self.labels) for d in self.datasets) or any(
            len(label) > 160 for label in self.labels
        ):
            raise ValueError("Invalid chart shape")
        return self
