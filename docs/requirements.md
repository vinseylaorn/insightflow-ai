# Software requirements specification

InsightFlow AI serves Cambodian business owners and managers across independently operated businesses. Retail, POS and DMS remain systems of record. The platform owns analytics copies, derived results and user preferences. No writes back to source systems. Launch languages are Khmer and English. The initial development milestone ends with the foundation. All business capabilities below are design commitments for later phases.

## Actors and use cases

| ID | Actor and input | Main flow and observable result | Alternative and acceptance check |
|---|---|---|---|
| UC01 | Member, verified email | Sign in, select permitted business and branches, rotate session, sign out | Revoked membership invalidates access on the next request and queued run |
| UC02 | Owner, date and currency | Change branch, category or period, inspect revenue and profit drilldown, compare previous period | Missing unit cost hides profit with a reason. Mixed USD/KHR returns separate totals |
| UC03 | Manager, product | Inspect sell-through, estimate depletion, review suggested reorder with lead time | Missing observation days prevents projection. No order is submitted |
| UC04 | Analyst, Khmer or English question | Resolve period, authorize tools, explain evidence, view table, change chart and save | Unknown tool or cross-tenant ID denied. Provider outage preserves history and offers retry |
| UC05 | Accountant, reporting interval | Run P&L, check summary, export with applied filters | Re-check permission before download. Khmer PDF must shape correctly |
| UC06 | Data steward with source permission | Register read-only source, preview mapping, validate, run sync, inspect history | Invalid row rolls back the batch. Replaying it after correction creates no duplicates |
| UC07 | Owner, schedule | Configure weekly report and in-app alert, view attempts | Retry uses same delivery identity. External channels disabled by default |
| UC08 | Manager, insight | Inspect evidence, ask a follow-up, save, mark read or dismiss | Expired evidence shown as stale. Flag requires human review |
| UC09 | Owner, member and branch | Grant a restricted role, inspect audit trail, revoke | Last active owner cannot be removed. Other branches never appear in search |

## Functional scope and traceability

| ID | Required behavior | Cases | Phase and specification |
|---|---|---|---|
| F01 | Account lifecycle, sessions, optional second factor, role and branch grants, audit | 01,09 | 3 [Security](security.md) |
| F02 | Bilingual responsive navigation, dashboard controls, demo, eight KPIs, nine visualizations | 02 | 4 [Design](ui-design-system.md) |
| F03 | Validated financial, product, customer, stock and branch aggregates | 02,03 | 5 [Metrics](metrics.md) |
| F04 | Conversations, controlled tools, chart actions and cost tracking | 04 | 6 [Assistant](ai-assistant.md) |
| F05 | Forecasts, inventory, baskets, segments and review alerts | 03,08 | 7 [ML](machine-learning.md) |
| F06 | Authenticated APIs, database and file connectors, mapping and synchronization | 06 | 8 [Integration](data-integration.md) |
| F07 | Reports, schedules, insights and notifications | 05,07,08 | 9 [Operations](reports.md) |
| F08 | Service readiness, reproducible builds, CI, operations and recovery | All | 2,10 [Deployment](deployment.md) |

## Non-functional acceptance targets

These are proposed test budgets, pending measurement and owner review.

- Security. Deny by default. Negative tests for each business, branch, role and resource pair, including downloads, caches and jobs. No live credentials in source, UI bundles, errors or telemetry.
- Integrity. Decimal arithmetic, explicit currency and provenance, UTC instants with local boundaries, FK enforcement and atomic idempotent imports. Reconcile drilldown totals to independent fixtures.
- Responsiveness. On the 2-core staging host use the 12-month demo with five concurrent readers. Target warm p95 below 800 ms for summary and 2.5 s for visible dashboard content. Queue training, sync and exports. Measure peak RSS before raising concurrency.
- Availability. Readiness fails on dependency loss, liveness remains independent. Proposed nightly backup RPO 24 h and restore RTO 4 h. Confirm with a timed restore before production.
- Maintainability. Strict TypeScript, typed Python, reviewed migrations, locked dependencies, contract tests and one owner per module. Structured logs carry request or job IDs. No raw prompts or PII.
- Accessibility. Test keyboard-only use, visible focus, WCAG AA contrast, zoom 200%, 360–1440 px layouts and Khmer line wrapping. Verify translated empty, degraded, loading and recovery states.
- Capacity. Mac M3 8 GB and shared 2 CPU / 8 GB VPS. Start with one API process, small pools, one worker slot and one scheduler per environment. No local LLM. Benchmark before deployment.
- Open decisions before real imports include source semantics, account retention and deletion periods, FX authority, model price schedule, business calendar and backup retention. Block affected paths until configured.
