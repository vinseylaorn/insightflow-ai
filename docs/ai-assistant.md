# AI assistant design · phase 6

```mermaid
sequenceDiagram
  actor Member
  participant Web
  participant API
  participant Model
  participant Tools
  Member->>Web: Question and selected filters
  Web->>API: POST chat with conversation
  API->>API: Check membership, branch set, locale and quota
  API->>Model: Minimal question and allowed schemas
  Model-->>API: Typed tool request
  API->>API: Reject unknown fields and resolve dates
  API->>Tools: Reauthorize, apply scope and compute
  Tools-->>API: Evidence with range and quality
  API->>Model: Redacted aggregate evidence
  Model-->>API: Proposed explanation with references
  API->>API: Validate claims and record usage
  API-->>Web: Stream approved text, tables and chart events
  Web-->>Member: Localized answer with evidence
```

Provider protocol exposes plan, explain and usage. Implement OpenAI server-side and a deterministic visibly labeled mock for development. No automatic live-to-mock fallback. No API key in the browser. Limit requests by token, time and tool rounds. Record model, counts, price version and estimated cost per call. Unknown prices stay unknown.

Allowlist get_sales_summary, get_profit_summary, get_top_products, get_inventory_status, get_customer_summary, compare_sales_periods, get_branch_performance, forecast_sales, predict_stock_shortage, generate_chart and generate_report. Enable each only after its service exists. Pydantic forbids extra fields, bounds dates, limits and enums. Tools receive scope from server context. Require explicit confirmation for costly exports. No SQL, shell, code execution or raw database access. Treat product names and connector text as untrusted. Minimize sent fields and use surrogate labels. Financial sentences interpolate verified evidence IDs. Reject invented figures. Include period, units, missing data and forecast status. Label hypotheses and suggest a check.

Detect Khmer script including mixed questions and Khmer numerals. Explicit reply language takes precedence, then question language, then UI locale. Preserve identifiers, product names and numbers. Example acceptance questions include «តើថ្ងៃនេះខ្ញុំលក់បានប៉ុន្មាន?» and “Compare this month with last month.” Resolve in business time.

SSE events include thinking, text, table, chart, usage, error and done. Abort disconnects safely. Persist ordered messages. Support create, rename, delete, history, suggestions, copy, regenerate and sanitized Markdown. Full page and floating panel share state, minimize, maximize and restore focus. Tables and exports reuse authorized result references.

## Chart contract

Strict JSON object with type fixed to chart, title, chart_type, currency (USD, KHR or null), labels, datasets of label and data, summary, period and quality. Allow line, bar, horizontal_bar, area, pie, donut, scatter, heatmap and stacked_bar. Bound label lengths, dataset counts and point counts. Category data must align with labels. Scatter uses finite [x,y] and heatmap uses [xIndex,yIndex,value] with bounded indices and y_labels. Reject unknown keys, code and untrusted URLs. Validate again with Zod. Map enums to local ECharts options with text-only tooltips. Localize titles, legends and tooltips. Offer compatible type changes, data view, PNG, Excel, save and fullscreen. Recompute saved widgets under current grants.

## Implemented local behavior

See [OpenAI function calling](https://developers.openai.com/api/docs/guides/function-calling/) and [quickstart](https://developers.openai.com/api/docs/quickstart). The optional Responses API adapter uses one required strict selection, a model identifier supplied by the operator and store=false. It sends the question with simple email, credential and long-number redaction. Do not enter personal or confidential information. No database rows or chart results go to the provider. The model selects the tool and explanatory intent. The service renders numerical claims and localized explanations from deterministic templates. This is intentionally narrower than the proposed multi-round flow above.

The browser consumes NDJSON, one text delta per line then one completed turn. The server streams after validating results. There is no unvalidated model stream. Conversation ownership is bound to membership and grant fingerprint. Demo threads and pins additionally use a session-family ID. Sign-out ends access. The stored demo records are not automatically purged. Pins recompute for current dashboard filters. Exports require fresh authorization. Printer output is a data table and summary, accessed with Save as PDF. Chart artwork is also available as PNG. Some display types are disabled for missing, negative or multi-series datasets.

Usage logs count successful calls and apply optional per-million token rates. Costs exclude provider-specific adjustments and failures. Live requests are capped at 100 per business in a 24-hour window and 30 chats per member per minute. Mock supports common phrases and relative periods, including simple follow-ups. It does not understand arbitrary questions. Forecasting, shortage prediction, scheduled reports and live data ingestion are later phases. Stock questions use observed balances against a threshold.
