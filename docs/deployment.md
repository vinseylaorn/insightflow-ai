# Deployment and recovery

```mermaid
flowchart TB
  Dev[develop] --> CI[GitHub Actions quality gates]
  CI --> Registry[GHCR immutable images]
  Registry --> Stage[staging Coolify project]
  Stage --> Approval[Manual production approval on main]
  Approval --> Prod[Production Coolify project]
  subgraph Environment
    Proxy[TLS ingress] --> Web[Next.js]
    Web --> API[FastAPI]
    API --> DB[(PostgreSQL volume)]
    API --> Cache[(Redis)]
    Scheduler[Beat] --> Cache
    Cache --> Worker[Celery worker]
    Worker --> DB
    DB --> Backup[Encrypted off-host backup]
  end
  Prod -.-> Proxy
```

Phase 2 is local only. Run the [macOS guide](../README.md). Use one Compose project per environment. Keep PostgreSQL and Redis private. Restrict published development ports to loopback. The future Coolify proxy terminates TLS for the web service. Add Nginx only if stream buffering or limits require it. Staging and production need different credentials, DNS, storage, network, signing keys, webhook secrets and databases.

Phase 10 delivery plan. On develop run Ruff, type checks, Pytest against disposable PostgreSQL and Redis, ESLint, TypeScript, component tests, Next build and Playwright. Build multi-stage non-root images, scan, publish immutable GHCR digests on approved branches, then deploy staging on staging. Promote tested digests on main only with explicit production authorization. Validate capacity on the shared 2-core VPS first. Limit worker parallelism and scientific library threads to one. Run migrations once in a release job using a dedicated role. Collect readiness and smoke checks before shifting traffic. No live webhook is configured.

## Backup and rollback runbook

Before destructive migrations and nightly, create a restricted custom archive, encrypt it with the operator-managed backup key, copy off-host and record checksum, migration revision and image digests. Example local rehearsal from the project root against a running development stack:

```sh
umask 077
mkdir -p backups
archive="backups/insightflow-$(date +%Y%m%d-%H%M%S).dump"
docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$archive"
shasum -a 256 "$archive"
docker compose exec -T postgres sh -c 'createdb -U "$POSTGRES_USER" restore_check'
docker compose exec -T postgres sh -c 'pg_restore --exit-on-error --no-owner -U "$POSTGRES_USER" -d restore_check' < "$archive"
docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d restore_check -c "TABLE alembic_version"'
```

Use a new empty restore target on each rehearsal. Check record counts, constraints, audit history and totals before cutover. If smoke tests fail, stop writes and job intake, capture diagnostics, switch to the previous compatible digest and recheck. Prefer expand/contract migrations. For incompatible schema restore the verified snapshot into a separate database, reconcile later events and obtain approval before routing. Never blindly downgrade a live database. Test restore and rollback times in staging.
