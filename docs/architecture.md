# System architecture

A modular monolith keeps one Python release, one transactional store and shared authorization. Celery runs the same code in separate processes. The web app uses a same-origin server boundary. This reduces deployment overhead on a shared host. Keep module contracts independent of ORM objects so measured bottlenecks can later move behind authenticated APIs.

```mermaid
flowchart LR
  Browser --> Web[Next.js App Router]
  Web --> API[FastAPI v1]
  API --> Gate[Identity and branch grants]
  Gate --> Services[Application services]
  Services --> Analytics[Metric services]
  Services --> Assistant[Assistant orchestrator]
  Assistant --> Analytics
  Assistant --> Provider[Restricted provider adapter]
  Services --> Repo[Scoped repositories]
  Analytics --> Repo
  Repo --> PG[(PostgreSQL)]
  Services --> Broker[(Redis)]
  Beat[Celery Beat] --> Broker
  Broker --> Worker[Celery worker with renewed grants]
  Worker --> Services
  Worker --> ML[Training and scoring]
  ML --> Repo
  Worker --> Import[Connector adapters]
  Import --> Source[Read-only sources]
  Import --> Repo
  Worker --> Delivery[Reports and notifications]
```

## Boundaries

| Package | Responsibility | Constraint |
|---|---|---|
| app/api/v1, schemas | Parse HTTP DTOs, inject dependencies, serialize | No financial math |
| core, middleware, utils | Typed configuration, request ID, errors, logs, small pure utilities | No implicit tenant globals |
| database, models, repositories | Engine lifecycle, mappings, scoped query objects | Session per request or job, bounded transactions |
| services | Use cases, grants, orchestration and commit | Pass immutable context explicitly |
| analytics | Deterministic metric definitions and data quality | Shared with reports, AI and ML |
| ai | Provider interface, tool schemas, localized presentation | No raw database handle |
| machine_learning | Feature windows, evaluation, model registry | Train outside HTTP |
| integrations | Mapping, normalization and read-only transport | Separate trust boundary |
| workers | Idempotent task entry points, scheduling, retries | Revalidate scope on execution |
| src/app, components, features | Routes, shared primitives, feature UI | Server first, interactive islands |
| hooks, services, stores, types, i18n, lib | Query hooks, HTTP client, view state, contracts, locales and helpers | Business facts stay in server state |

## Decisions and failure handling

Use PostgreSQL as truth. Redis provides task transport and disposable cache only. After commit, invalidate by data revision. Keys include business, exact allowed branch set, role revision, filter hash, currency, timezone and metric version. Never share private browser query caches after sign-out or business switch. A cache miss recomputes scoped results. Durable job records permit recovery after broker loss.

A request enters through a trusted proxy, receives a correlation ID, resolves an authenticated principal, verifies membership and scope, then calls one service transaction. Enqueue after commit using an outbox when side effects matter. Serialize IDs and windows in job messages. Workers load their own session, lock a unique run key, re-check grants and write a durable outcome. Isolation and authorization precede aggregation.

Start with indexed queries. Add daily rollups only after profiling and reconcile against facts after late refunds. If training competes with requests, move the worker first. For future extraction, replace the service interface with a versioned transport and outbox events before separating tables. Avoid distributed writes.

Phase 2 implements only web status, API foundation, migrations, store probes and Celery infrastructure. See [API](api.md), [ERD](database.md), [deployment](deployment.md), [roadmap](development-roadmap.md).
