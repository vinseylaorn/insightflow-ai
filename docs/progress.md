# Progress

## Phase 1 · Analysis and design

Created the standalone design index, requirements, use cases, six diagram families, relational specification, API, metric, security and UI contracts, rollout plan and Khmer explanations. No business tables or production connections. See [roadmap](development-roadmap.md) for ownership of future features.

Verified with headless Chrome and Mermaid 11.17.2. All 8 diagrams rendered, 34 internal links resolved across 16 Markdown files, and 41 required table names matched. Reproduce from the project root with Chrome installed:

```sh
tools_dir=$(mktemp -d)
npm install --prefix "$tools_dir" --ignore-scripts mermaid@11.17.2 @playwright/test@1.66.1
NODE_PATH="$tools_dir/node_modules" node infrastructure/check-docs.cjs
```

The first browser launch was blocked by the local sandbox. The approved headless run succeeded. This verifies documentation structure and rendering only. The next phase is the runtime foundation.

## Phase 2 · Project foundation

Implemented an isolated local stack. Backend includes typed settings, JSON HTTP logs, request IDs, error handling, versioned routes, OpenAPI, separate liveness and readiness, SQLAlchemy connections, Redis checks, a shared Celery app and Alembic baseline. Frontend includes strict Next.js App Router, Tailwind, Zod, next-intl, locally bundled fonts, Khmer and English status display, theme controls and automatic or manual refresh.

Added backend/app module boundaries, backend/migrations, backend/tests, frontend/src, frontend/tests, infrastructure scripts, environment examples, lock files, two multi-stage Dockerfiles, Compose and a private production preview overlay. Reserved .github/workflows for phase 10. See [macOS commands](../README.md) and [មេរៀន Python](python-learning-kh.md).

### Verification · 2026-12-24, Apple Silicon

| Check | Observed result |
|---|---|
| Compatibility | Python 3.12.16 and uv 0.14.0 resolved the lock before installation. uv pip check passed for 49 installed packages. Node 24.11.0 and npm 11.6.1 passed strict engine and peer resolution and clean install |
| Backend | 8 Pytest cases passed including degraded checks, error redaction and private production docs. Strict mypy passed on 26 files. Ruff passed on 28 files after formatting |
| Frontend | ESLint, strict TypeScript and standalone production build passed |
| Docker | Both images built. All six services reported healthy. Both Compose definitions passed config validation when the production override was layered over the base |
| Data | Revision 0001_foundation at head, no Alembic schema drift. PostgreSQL read back 1.2500 in a rolled-back temporary transaction. Redis PONG, worker ping and Beat process check passed |
| HTTP | 200 for health, readiness, v1 status, Swagger and OpenAPI. Web proxy returned ready with both stores ok |
| Browser | 3 Playwright tests passed in Chrome including real web-to-store path, keyboard controls, mobile Khmer dark mode, simulated service failure, invalid payload and recovery |

The initial Starlette deprecation was resolved with httpx2. npm reports ESLint 9 as deprecated. Kept 9.39.5 for the supported peer ranges of Next's React, imports and accessibility plugins. Recheck that toolchain on upgrade. The status view covers web, API and both stores. Compose monitors Celery separately. Beat has no business schedules yet.

### Scope boundary

Local ARM64 verification only. No business schema, production hardening, account access, actual sales, dashboard, AI, model training, connectors, reports, external notifications or deployment. UI libraries and data science packages that require those features are deferred until used. No restore rehearsal, Linux VPS benchmark, amd64 image test or live service integration was performed. The next gated phase is **Phase 3 — Authentication and Authorization**. Await review before starting it.

## Phase 3 · Identity and branch authorization

Added revision 0002, accounts, role permissions, branch assignments, opaque cookie sessions, rotating refresh families, origin and custom-header CSRF checks, Redis throttling, optional TOTP, local verification and reset mailbox and audit records. Actual run with Python 3.12 on macOS passed 11 pytest tests, Ruff and mypy. Covered replay, sign-out, MFA reuse, password reset, cross-business and branch membership checks. Frontend and PostgreSQL integration verified with the subsequent demo. No email is sent externally. Phase 4 adds a development workspace.

## Phase 4 · Demo and dashboard

Moved the service monitor to /status and added the root login, demo entry, responsive bilingual layout, 8 KPI cards and 9 visualizations. Revision 0003 seeds a development-only business at first start. Ran 13 backend tests. Seed replay, required counts and separate currency checks passed. Fixed a PostgreSQL duplicate constraint name by including every key column. A clean migration and Alembic drift check then passed. Verified the 30-day desktop and 7-day mobile Khmer views in Chrome. The baseline uses seven previous observed days, not a trained forecast. Next step was the analytics drilldowns.

## Phase 5 · Ledger and analytics

Added Decimal ledger, branch-scoped summaries, daily buckets, expenses and cost completeness, historical stock, breakdowns and six searchable analytics pages. Ran 15 Python tests, Ruff, strict mypy, TypeScript and ESLint. Docker production builds succeeded. Five Playwright tests passed including drilldowns, language, filters, pagination, search, sign-out and the existing monitor. Current demo assumes one tender per sale and a single allocated return per line. No live source normalization. Next step is assistant integration.

## Phase 6 · Local assistant and chart workflow

Revision 0004 adds private conversation turns, token accounting and scoped saved charts. The full-page and floating interfaces share one session. Added Khmer and English language selection, streamed Markdown, conversation management, chart schema validation, nine visualization options, export and recalculated dashboard pins. See [running API](api.md), [usage](../README.md) and [Khmer explanations](python-learning-kh.md).

### Final verification · 2026-12-24

- Host and container builds on Apple Silicon. Backend 26 Pytest cases passed, Ruff passed on 49 formatted files and mypy passed on 44. Frontend strict TypeScript, ESLint and Docker production build passed. The original .env stays ignored.
- Six local services healthy. PostgreSQL revision 0004_assistant at head. No migration drift. The smoke script passed. Observed 15,484 demo receipts including 15,189 completed, with local dates 2025-12-24 through 2026-12-24 inclusive. The snapshot remains fixed on restart.
- Seven Playwright tests passed against port 3310. Covered the monitor, desktop and mobile filters, Khmer, analytics navigation, pagination, sign-out, streaming response, conversation rename/delete, changing charts, PNG and XLSX downloads, saved chart removal, a follow-up question and the print layout. Chromium generated a PDF with Noto Sans Khmer in a headless print check. The OS save dialog was not automated.
- A separate disposable stack also verified browser registration, reading a local challenge, verification, password login, reset and login with the new password. No live email. Tested OpenAI request construction, error handling and invalid tool rejection with an SDK test double. No paid or live model call.
- Browser captures from the seeded business are in [desktop](screens/overview.png), [mobile](screens/km.png) and [assistant](screens/chat.png). These illustrate a single test snapshot.

### Known limitations and next milestone

This is a local demo. Language, theme and view preferences reset on reload. Email uses the development mailbox. MFA lacks recovery codes. A new private business has no imported data. Live OpenAI responses and billing remain unverified. Mock handles recognized patterns, not arbitrary dialogue. Answers use controlled bilingual explanations. Detailed historical reporting, multiple settlement/refund allocations, full database row policies, jobs and production delivery are not release-ready. No external database, VPS or Coolify resource was changed. Phase 7 introduces evaluated forecasting, inventory predictions, recommendations, customer segments and anomaly review.

### UI update · Dropdowns and hover feedback

The dashboard, assistant, chart controls and membership form share a selection component. Open the period filter to preview the dates for each preset in English or Khmer. A check marks the applied value. Hovering an option previews the row without changing the filter. Press Enter to choose, Escape to cancel, or Tab to leave. Arrow keys, Home, End and typing a label navigate the list. The account and stock menus open beside their buttons.

These menus use the browser's native Popover API. Screenshots show the [English desktop view](screens/dropdown.png) and [Khmer mobile view](screens/dropdown-km.png). Playwright used local Chrome with the demo dataset and emulated touch. TypeScript, ESLint, the Docker frontend build and 11 browser tests passed. No database or API changes.
