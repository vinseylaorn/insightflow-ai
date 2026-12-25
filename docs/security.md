# Security design

Phase 2 has public diagnostic endpoints only. Keep the stack local. Phase 3 introduces authentication before any business data is served.

## Identity and authorization

Hash passwords with Argon2id, tune against staging memory, cap parallel logins and rehash on policy change. Verification and reset use purpose-bound expiring random single-use tokens stored as digests. Respond uniformly and rate-limit. Revoke existing sessions after reset. Optional TOTP enrollment requires recent authentication, encrypted seed and hashed one-use recovery codes.

Use short-lived access tokens with issuer, audience, expiry and session ID. Rotate opaque refresh cookies atomically with row locks and revoke the family on reuse. Secure HttpOnly SameSite cookies in production, restricted paths and explicit expiry. Validate Origin and session-bound CSRF tokens on unsafe methods including refresh and logout. Restrict CORS to configured origins. Never put credentials in localStorage.

| Role | Default capabilities inside explicitly granted scope |
|---|---|
| Super Admin | Platform operations and tenant provisioning. Business data requires audited explicit membership |
| Business Owner | All business actions, grants, billing configuration, integrations and audit |
| Manager | Branch dashboards, stock, recommendations, reports, alerts and scoped AI |
| Accountant | Finance and P&L, authorized exports, financial AI tools |
| Analyst | Aggregates, forecasts, segments and non-identifying AI queries |
| Viewer | Read approved summary widgets only |

Resolve active user → business_members → user_roles → role_permissions and intersect branch_grants with resource scope. No inferred access by role name. Check permissions in service entry points for APIs, search, tools, jobs and downloads. Bind tenant context to every query and cache. Use PostgreSQL row policies as a second defense with transaction-local scope and a non-owner runtime role. Audit changes and failures with trace ID, actor, time, target and redacted diff. Never log credentials, SQL parameters or raw personal data.

## Threats and tests

- Cross-business references or revoked permissions. Require composite keys and fresh grants. Exercise two tenants with overlapping external IDs, two branches and revoked queued jobs.
- Prompt injection or stored XSS. Treat all imported strings as data, reject executable options, sanitize Markdown, escape HTML and neutralize spreadsheet formula cells. Validate evidence and costs server-side.
- Connector abuse. Enforce approved destinations, TLS, least privilege, outbound restrictions, bounded parsers and explicit credential rotation. Protect backups and source secrets with separately managed keys.
- Abuse and replay. Apply quotas, CSRF, single-use tokens, deduplication and audit. Test provider outages, stale cache, retries, token reuse and concurrency. Security acceptance requires an independent review before exposing any service.

## Development boundaries through phase 6

Access is by opaque random cookie, expiring in 15 minutes. A rotated refresh token lasts seven days from issuance. Each protected request checks live membership. Unsafe operations require the custom header and the same-origin gateway checks browser Origin. Login, challenges, signup, MFA and chat calls have rate limits. Local verification and recovery are developer-controlled through the backend container mailbox. No messages are sent externally. TOTP enrollment uses an encrypted seed and a dev-only fallback key derived from the local database secret. Configure an independent MFA_KEY before enabling outside development. Production identity delivery, second-factor recovery, dedicated database roles, PostgreSQL row policies, full audit retention, breach response and penetration testing remain release requirements. Keep the local services on loopback.
