#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
docker compose config --quiet
docker compose exec -T backend alembic current --check-heads
docker compose exec -T backend alembic check
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U insightflow -d insightflow <<'SQL'
BEGIN;
CREATE TEMP TABLE connection_check (amount numeric(20,4) NOT NULL);
INSERT INTO connection_check VALUES (1.2500);
SELECT amount FROM connection_check;
ROLLBACK;
SQL
docker compose exec -T redis redis-cli ping | grep -qx PONG
docker compose exec -T celery-worker celery -A app.workers.celery_app:celery_app inspect ping --timeout 4 | grep -q pong
docker compose exec -T celery-beat sh -c 'kill -0 "$(cat /tmp/beat.pid)"'
docker compose exec -T frontend node - <<'JS'
const assert = require("node:assert/strict");
(async () => {
  const base = "http://backend:8000";
  for (const path of ["/health", "/ready", "/api/v1/status", "/docs", "/openapi.json"]) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, path);
    assert.ok(response.headers.get("x-request-id"));
  }
  const status = await fetch("http://127.0.0.1:3000/api/status");
  assert.equal(status.status, 200);
  assert.deepEqual(await status.json(), {status: "ready", postgres: "ok", redis: "ok"});
  console.log("API, database, Redis, worker, scheduler and web checks passed");
})();
JS
