# Development roadmap

Each phase retains earlier tests, updates [progress](progress.md), records real failures and adds [Khmer learning notes](python-learning-kh.md). Proceed in order. Current local milestone covers phases 1–6. Phases 7–10 remain planned.

| Phase | Deliverable | Exit test |
|---|---|---|
| 1 | Requirements, use cases, architecture, ERD, contracts and UI system | Check links, required entities and Mermaid rendering. Review scope against brief |
| 2 | Locked Next.js, FastAPI, Postgres, Redis, Alembic and Celery foundation | Build, lint, type-check, test probes and migration, verify browser and real stores |
| 3 | Accounts, businesses, roles, branch grants and audit | Login, logout, reset, MFA, refresh replay, CSRF, revoked roles and cross-tenant denial |
| 4 | Responsive bilingual dashboard, demo and shared filter contract | Verify seed counts, reproducibility, translations, theme, keyboard, all widgets and filters |
| 5 | Reconciled analytics and drilldowns | Empty, missing, zero, cancelled, discounted, refunded, duplicate, invalid dates, mixed currency and allocation fixtures |
| 6 | AI assistant, provider, history and dynamic charts | Both languages, malformed tool output, unauthorized actions, streaming, outage and budget tests |
| 7 | Forecasting, inventory, baskets, RFM and anomaly review | Chronological baselines, leakage, sparse history, zero demand, units and human review tests |
| 8 | Read-only sources, mapping and sync | Test authorized fixtures, preview, replay, checkpoint rollback, schema drift and unavailable APIs |
| 9 | Reports, notifications, automation and insights | Verify Khmer shaping, export totals, revoked permissions, retries and deduplication |
| 10 | Security, performance, CI, GHCR and Coolify preparation | Complete regression suite, staging capacity, restore and rollback rehearsal before any release |

## Demo acceptance fixture

Development-only seed with fixed random seed and explicit anchor date. One visibly marked Cambodian retail business with Phnom Penh, Siem Reap and Battambang branches, 10 categories, 100 realistically priced products, 500 customers and at least 10,000 sales over 12 months. Include replenishment, expenses, refunds, seasonal peaks, promotions, low stock and unusual amounts. Separate currencies, create a development-only account and run without external services. Ensure repeat imports are idempotent. Reject demo provisioning outside development.

## Dependencies

Phase 4 uses a tested subset of the metric services expanded in phase 5. Reuse those services for AI. Enable forecast, sync and scheduled report tools only when the corresponding permission-checked modules pass their gates. Keep dashboard and assistant exports on one shared renderer. Reserve production workflows, resource tuning and deployment validation for phase 10. No external delivery, real source connection or deployment without authorization.
