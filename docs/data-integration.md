# Data integration design · phase 8

```mermaid
flowchart TD
  Trigger[Manual or scheduled run] --> Authorize[Renew grants and lock source]
  Authorize --> Read[Fetch read-only page after checkpoint]
  Read --> Map[Versioned mapping and normalization]
  Map --> Valid{Valid scope and data?}
  Valid -->|No| Reject[Rollback and log redacted error]
  Valid -->|Yes| Upsert[Upsert by source and external key]
  Upsert --> Commit[Commit data and checkpoint atomically]
  Commit --> More{More pages?}
  More -->|Yes| Read
  More -->|No| Done[Reconcile totals and refresh affected windows]
  Reject --> Retry[Retry transient errors with bounded backoff]
```

Prefer authenticated Laravel REST endpoints for Retail. Obtain approved API documentation or authorized schema first. No assumed source table names, writes, triggers or changes to Retail, POS or DMS. Scope exports by business and branch at both ends. Insist on read-only database accounts for MySQL and PostgreSQL. For REST require TLS, token rotation, pagination and documented stable IDs. For CSV and Excel bound file size, worksheet dimensions and decompression, reject macros, ignore formulas and validate encoding.

A connector implements test, describe, preview and fetch_page(checkpoint, limit) returning typed records and the next cursor. Users register encrypted credentials, test access, preview masked rows, map required fields and unit conversions, choose interval, run manually and view run history and errors. Restrict outbound targets and redirects. Secrets live behind an encrypted reference with separate key storage.

Normalize identifiers, timezone, Decimal currency, tax basis, statuses and base units. Reject unknown branches, ambiguous timestamps, incompatible schema changes and unresolved foreign keys. Persist only in InsightFlow PostgreSQL. Upsert by tenant, source, entity and immutable external key. Use a stable timestamp plus ID cursor or provider continuation, overlap late updates and deduplicate by version. File imports use digest plus record identity. Serialize runs per source. A failed page leaves its checkpoint untouched. Reconcile row counts, revenue and coverage before marking a window complete. Retry timeouts and 429 with jitter and a limit. Stop on permission or schema failures.
