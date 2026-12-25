# Metric contract v1

All calculations run in Python services over authorized rows. For every response include metric version, inclusive local dates, IANA timezone (default Asia/Phnom_Penh), currency, source freshness and completeness reasons. Convert local midnight through midnight after the end date to a half-open UTC interval. Previous period is the immediately preceding equal count of calendar days unless explicitly comparing calendar periods. Use the same cut-off for partial days. Distinguish confirmed zero activity from an unsynchronized window.

## Recognition

- Use posted, completed sales only. Exclude cancelled, void and draft transactions. Record refunds once on the posting date against original line allocations. Preserve history on corrections. Never subtract a refund twice through status and ledger.
- Normalize tax-inclusive amounts to pre-tax. Gross = sum(quantity × unit price before tax). Allocate order discounts proportionally after item discounts. Distribute rounding residue by largest remainder with a stable line ID tie-break. Reject impossible discounts or cumulative refunds above the original consideration.
- Revenue = gross − line and allocated discounts − posted pre-tax refunds after discount. Exclude tax collected, refunded tax, tips and payment transfers. Allocate split tenders by paid proportion, including refund reversals. Reconcile to revenue.
- COGS = sum(quantity × captured unit cost) less original cost of restocked returns. No reversal for a refund without returned goods. Expenses are posted operating expenses net of reversals, excluding inventory purchases, COGS and pass-through tax.
- Net profit in this product = revenue − COGS − expenses. Missing cost, unknown returns, incomplete expense feed or missing scoped attribution produces null with reason. An explicitly complete empty expense ledger counts as zero. Shared expenses require an approved allocation rule before category profit.
- Use Decimal throughout. Round only at allocation or display boundaries using configured currency precision (default USD 2, KHR 0, half-up). Maintain separate currency groups. Optional conversion requires explicit positive rate, base, quote, source and effective date for each conversion. Return original totals and provenance. No implicit FX.

## Dashboard

| Metric | Rule |
|---|---|
| Total Revenue, Net Profit, Total Expenses | Recognition above, period flows |
| Total Orders | Distinct completed sale IDs, including subsequently refunded orders |
| Total Customers | Distinct purchasing customer IDs, excluding anonymous checkouts |
| Average Order Value | Period revenue / total orders. Null if denominator zero |
| Inventory Value | End-of-window on-hand × known cost in base units per SKU and branch. Unknown or inconsistent snapshot gives incomplete |
| Low Stock Products | Distinct SKUs with at least one selected branch at or below its reorder point, including zero. Report unknown count separately |

For each KPI provide previous value, delta = (current − previous) / abs(previous) × 100, trend and aligned sparkline. Undefined comparison for missing values or zero denominator. Expense growth is adverse. Aggregate line shares for category, product, branch and payment charts. Count distinct orders after filtering. Heatmap uses local weekday and hour. Customer growth counts first qualifying purchases using prior history. Inventory uses status at cutoff. Forecast overlays retain training cutoff and separate predicted series.

Acceptance fixture in USD. Two units at 10 each with total discount 2 and tax 1.80 produce revenue 18. A same-period restocked one-unit refund of 9 plus tax 0.90 leaves revenue 9. At cost 4 each, COGS becomes 4. Expenses 3 yield profit 2. A cancelled sale contributes nothing. Removing the cost yields null profit. A KHR sale creates a separate series.
