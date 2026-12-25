# HTTP contract

## Foundation

GET /health indicates a running API process. GET /ready probes PostgreSQL at the expected Alembic revision and Redis PING independently. HTTP 200 requires both. HTTP 503 reports failed checks without connection details. The web app proxies this probe at /api/status without caching. GET /api/v1/status returns service identity and API version. Swagger at /docs and schema at /openapi.json in development. All API responses include X-Request-ID. Errors use {"error":{"code":"not_found","message":"Not found"},"request_id":"..."}.

## Planned v1 resources

All paths below are relative to /api/v1. Require authenticated membership except for login, recovery and verification entry points. See [permissions](security.md).

| Phase | Methods and routes | Request and outcome |
|---|---|---|
| 3 | POST /auth/login, /auth/refresh, /auth/logout, /auth/forgot-password, /auth/reset-password, /auth/verify-email, /auth/mfa/verify | Credentials or single-use challenge to session. Recovery returns generic 202. Logout 204 |
| 3 | GET /users, /businesses, /branches, /roles, /permissions, /audit-logs. POST /businesses, /branches, /members. PATCH or DELETE /members/{id}. GET or PATCH /settings | Authorized directory and scoped preferences |
| 4–5 | GET /dashboard/summary, /analytics/{sales,revenue,profit,products,customers,inventory,branches} | Period and comparison, quality, KPIs, series, paged detail |
| 6 | POST /ai/chat, /ai/charts, /ai/conversations. GET /ai/conversations, /ai/conversations/{id}. PATCH or DELETE /ai/conversations/{id}. POST /dashboard/widgets | Scoped stream or validated chart, private history and saved configuration |
| 7 | GET /forecasts/sales, /forecasts/inventory, /recommendations/products, /anomalies, /analytics/segments | Horizon, evaluation, inventory and review evidence |
| 8 | GET or POST /data-sources. PATCH or DELETE /data-sources/{id}. POST /data-sources/{id}/{test,preview,sync}. PUT /data-sources/{id}/mapping. GET /data-sources/{id}/jobs | Redacted config and job status |
| 9 | GET or POST /reports, /report-schedules, /automations. GET /reports/{id}/download. GET /notifications, /ai/insights. PATCH /notifications/{id}, /ai/insights/{id} | Authorized artifacts and personal state |

## Shared semantics

X-Business-ID identifies the active business. Repeated branch_id parameters must be a subset of grants. Omitted means all granted branches. Apply scope before joins. Dates start_date and end_date use ISO local dates, optional category_id, currency and locale. Reject inverted ranges with 422. Use [metric rules](metrics.md). Response monetary values are decimal strings with currency. Unknown values are null with quality reasons. Charts use range-checked display copies.

Example future request: GET /api/v1/analytics/profit?start_date=2026-01-01&end_date=2026-01-31&currency=USD with membership and branch context. Missing costs yield HTTP 200 with data.net_profit null, data.currency USD and meta.quality containing missing_cost, plus the resolved period.

List responses carry data and meta.next_cursor. Default limit 25, maximum 100. Use opaque cursors bound to scope, filters and stable (sort_key,id), with allowlisted sort and direction. POST creates 201 with Location, jobs 202 with status URL. Idempotency-Key on imports, generation and delivery, unique per tenant, operation and request hash. Conflict 409 on changed input. Bound upload size and report interval.

401 unauthenticated, 403 forbidden action, 404 inaccessible object, 409 conflict, 422 invalid input, 429 with Retry-After, 503 unavailable. Limit login by account and IP, chat by user and tenant budget, exports by queue capacity in Redis. Fail closed on missing security state. Version breaking changes under /api/v2. Contract-test OpenAPI and generated clients before release.

## Running contract after phase 6

Use GET /openapi.json on the API service as the executable source of truth. Browser requests under /api/v1 are forwarded by Next.js. All mutations require X-InsightFlow set to 1, an allowed Origin for browser requests and same-origin requests through the web gateway. Cookies are HttpOnly and SameSite Strict. X-Business-ID selects a granted workspace on scoped endpoints.

- POST /auth/demo establishes a development session. POST /auth/register, /auth/verify-email, /auth/forgot-password and /auth/reset-password use local challenges. POST /auth/mfa starts or confirms enrollment or disables it with password and code. Login accepts email, password and optional otp. POST /auth/refresh rotates the session, POST /auth/logout revokes its family.
- GET /businesses returns the profile and accessible branches. POST /businesses and /branches create workspaces and locations. PUT /members assigns one role and a branch set to a verified user. Read /users or /audit-logs as owner.
- GET /dashboard/summary and /analytics/{sales,revenue,profit,products,inventory,customers,branches} accept start, end (inclusive ISO), branch, category, currency and lang. Details also support page, limit and direction. The current contract supports a single branch or all grants. Empty coverage is explicitly flagged. Values are rounded JSON display numbers computed with Decimal.
- POST /ai/chat and /ai/charts accept question, filters, optional conversation_id and language. The response is newline-delimited JSON deltas followed by the validated turn and conversation ID. First message creates a thread. GET /ai/conversations, GET, PATCH or DELETE /ai/conversations/{id} manage threads. GET /ai/messages/{id}/export rechecks export access. POST /dashboard/widgets saves a chart plan, POST /dashboard/widgets/results recomputes and DELETE /dashboard/widgets/{id} removes it.

The earlier cursor, multi-branch, schedule, integration and forecast contracts remain design targets.
