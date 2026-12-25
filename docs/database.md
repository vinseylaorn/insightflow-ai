# Database design

Target logical PostgreSQL schema for phases 3–9. Phase 2 installs an empty Alembic baseline only. Each diagram shows ownership and cardinality. Shared parent names across diagrams identify the same table.

## Conventions

- Use UUID primary key id, created_at and updated_at timestamptz with UTC instants. Use deleted_at on mutable catalog, identity, configuration and conversation records. Preserve ledgers through reversals. Append-only records cannot be silently rewritten.
- Every tenant table has non-null business_id referencing businesses and unique (business_id, id). Global tables are users, permissions, account_challenges and refresh_tokens. Businesses are the root. Enforce same-business composite FKs for every tenant edge, including children. The diagram omits repeated direct tenant links. Global login events use a separate security log before a business is known.
- Parent names in the FK column imply singular *_id UUID fields. A question mark marks optional data. An exclamation marks a unique key, tenant-prefixed where applicable. Short names member_id, model_id, order_id, source_id, job_id and conversation_id refer to their displayed parent. Unique active email uses normalized case. Avoid reusing external IDs after soft deletion.
- Amounts numeric(20,4), quantities numeric(20,6), rates and AI costs numeric(24,10), currency char(3) checked USD or KHR. Child lines inherit currency. Dates use date, instants timestamptz, counts integer, flags boolean. Use constrained text enums and validated versioned jsonb only for variable payloads, filters and evidence. Reject negative prices, nonpositive sale quantities and invalid date windows. Flag negative stock for review.
- Imported facts carry source_id and external_id with unique (business_id, source_id, entity-specific external_id). Include line identity for split records. Lock source checkpoints and affected balances in the write transaction. Default ON DELETE RESTRICT. Cascade only disposable junctions. Redact personal fields under the retention policy.
- Index every referencing FK. Add (business_id, branch_id, posted_at, id) for sales and expenses, (business_id, product_id, sale_id) for lines, (business_id, inventory_id, occurred_at) for movement, (business_id, customer_id, posted_at) for RFM, (business_id, member_id, read_at) for inbox, (status, next_retry_at) for job_runs and partial (next_at) for enabled schedules.
- Store exact branch sets on multi-branch resources in per-resource join tables with composite owner and branch FKs, including threads, insights, models, reports, rules, sources and widgets. Require all referenced branches at access time. A hash accelerates cache lookup only. Empty grants deny access. Single-branch facts inherit through parents where unambiguous.

## Identity

```mermaid
erDiagram
  businesses ||--o{ branches : scopes
  businesses ||--o{ business_members : scopes
  users ||--o{ business_members : scopes
  business_members ||--o{ branch_grants : scopes
  branches ||--o{ branch_grants : scopes
  businesses ||--o{ roles : scopes
  roles ||--o{ role_permissions : scopes
  permissions ||--o{ role_permissions : scopes
  business_members ||--o{ user_roles : scopes
  roles ||--o{ user_roles : scopes
  users ||--o{ refresh_tokens : scopes
  users ||--o{ account_challenges : scopes
  business_members |o--o{ audit_logs : scopes
  businesses ||--o{ settings : scopes
  business_members |o--o{ settings : scopes
```

| Table | Parents | Additional fields and keys | Relationship and invariant |
|---|---|---|---|
| users | - | email_normalized!, password_hash, verified_at?, mfa_ciphertext?, status | One identity may belong to several businesses |
| businesses | - | slug!, name, timezone, default_currency, is_demo | Owns every tenant record |
| branches | businesses | code!, name, timezone? | Defines selectable locations |
| business_members | businesses users | user_id!, status, grants_version | One membership per user per business |
| branch_grants | business_members branches | member_id + branch_id! | Restricts members to approved locations |
| roles | businesses | code!, name, scope | Tenant roles define capability groups |
| permissions | - | code!, description | Global capability catalog |
| role_permissions | roles permissions | role_id + permission_id! | Maps capabilities to roles |
| user_roles | business_members roles | member_id + role_id! | Assignments apply inside one business |
| refresh_tokens | users | digest!, family_id, expires_at, consumed_at?, revoked_at? | Single-use rotation with family revocation |
| account_challenges | users | purpose, digest!, expires_at, used_at? | Verification and recovery challenges |
| audit_logs | business_members? | actor_id?, action, resource_type, resource_id?, request_id, occurred_at | Append-only attribution including system events |
| settings | businesses business_members? | scope, key, value_json | Unique active preference by scope, owner and key |

## Ingestion and commerce

```mermaid
erDiagram
  businesses ||--o{ data_sources : scopes
  data_sources ||--o{ data_source_mappings : scopes
  data_sources ||--o{ sync_jobs : scopes
  sync_jobs ||--o{ sync_logs : scopes
  businesses ||--o{ categories : scopes
  businesses ||--o{ suppliers : scopes
  categories ||--o{ products : scopes
  suppliers |o--o{ products : scopes
  businesses ||--o{ customers : scopes
  branches ||--o{ sales : scopes
  customers |o--o{ sales : scopes
  sales ||--o{ sale_items : scopes
  products ||--o{ sale_items : scopes
  sales ||--o{ payments : scopes
  sale_items ||--o{ refunds : scopes
  branches ||--o{ expenses : scopes
  categories |o--o{ expenses : scopes
  branches ||--o{ inventory : scopes
  products ||--o{ inventory : scopes
  inventory ||--o{ inventory_movements : scopes
  sale_items |o--o{ inventory_movements : scopes
  branches ||--o{ purchase_orders : scopes
  suppliers ||--o{ purchase_orders : scopes
  purchase_orders ||--o{ purchase_order_items : scopes
  products ||--o{ purchase_order_items : scopes
  businesses ||--o{ exchange_rates : scopes
  data_sources ||--o{ coverage_windows : scopes
  branches ||--o{ coverage_windows : scopes
```

| Table | Parents | Additional fields and keys | Relationship and invariant |
|---|---|---|---|
| data_sources | businesses | name!, kind, secret_ref, checkpoint?, interval, enabled | Owns connector state and encrypted secret reference |
| data_source_mappings | data_sources | source_id + version + field!, target, transform | Versioned mapping per source field |
| sync_jobs | data_sources | source_id + run_key!, status, start_cursor, end_cursor?, started_at | One durable import attempt group per window |
| sync_logs | sync_jobs | attempt, row_ref?, status, error_code?, occurred_at | Redacted diagnostics per batch |
| categories | businesses | code!, name | Product grouping |
| suppliers | businesses | code!, name, lead_days? | Lead time defaults for replenishment |
| products | categories suppliers? | sku!, name, base_unit, safety_stock | One category and optional preferred supplier |
| customers | businesses | customer_ref!, display_name | Pseudonymous ID for segmentation |
| sales | branches customers? | receipt_ref, posted_at, status, currency, discount, tax | Guest sales allowed. Unique receipt within branch and source |
| sale_items | sales products | sale_id + line_no!, quantity, unit_price, unit_cost?, discount, tax | Historical price and cost per line |
| payments | sales | reference!, tender, amount, paid_at | Several tenders can settle one sale |
| refunds | sale_items | refund_ref + line_no!, posted_at, quantity, net_amount, tax, restocked | Partial returns allocated to original lines |
| expenses | branches categories? | reference!, amount, currency, posted_at, kind | Expense attribution controls scoped profit |
| inventory | branches products | branch_id + product_id!, on_hand, backorders, unit_cost?, currency, as_of | Current balance derived from movements |
| inventory_movements | inventory sale_items? | reference!, quantity_delta, kind, occurred_at | Append-only history for snapshots |
| purchase_orders | branches suppliers | reference!, expected_at, status, currency | Inbound commitments |
| purchase_order_items | purchase_orders products | order_id + line_no!, ordered, received, unit_cost | Open remainder feeds inventory position |
| exchange_rates | businesses | base + quote + effective_date + source!, rate | Explicit conversion evidence |
| coverage_windows | data_sources branches | dataset, from_at, until_at, completeness | Tracks confirmed coverage separately from absence of rows |

## Models and operations

```mermaid
erDiagram
  businesses ||--o{ model_versions : scopes
  model_versions ||--o{ model_metrics : scopes
  model_versions ||--o{ forecasts : scopes
  branches |o--o{ forecasts : scopes
  business_members ||--o{ ai_conversations : scopes
  ai_conversations ||--o{ ai_messages : scopes
  ai_messages ||--o{ ai_usage : scopes
  businesses ||--o{ ai_insights : scopes
  ai_insights ||--o{ insight_states : scopes
  business_members ||--o{ insight_states : scopes
  branches ||--o{ recommendations : scopes
  products ||--o{ recommendations : scopes
  branches ||--o{ anomaly_alerts : scopes
  business_members ||--o{ report_schedules : scopes
  business_members ||--o{ reports : scopes
  report_schedules |o--o{ reports : scopes
  business_members ||--o{ automation_rules : scopes
  automation_rules |o--o{ job_runs : scopes
  report_schedules |o--o{ job_runs : scopes
  business_members ||--o{ notifications : scopes
  job_runs |o--o{ notifications : scopes
  business_members ||--o{ dashboard_widgets : scopes
```

| Table | Parents | Additional fields and keys | Relationship and invariant |
|---|---|---|---|
| model_versions | businesses | name + version!, trained_at, cutoff, scope_hash, artifact_ref?, checksum? | Immutable training lineage |
| model_metrics | model_versions | model_id + split + metric!, value?, n | Validation results per split |
| forecasts | model_versions branches? | model_id + series_key + target_date!, currency, estimate, lower_bound?, upper_bound? | Series identifies eligible scope and product |
| ai_conversations | business_members | title, locale, scope_hash | Private thread owned by a member |
| ai_messages | ai_conversations | conversation_id + sequence!, kind, content, tool_ref? | Ordered chat and validated result references |
| ai_usage | ai_messages | call_ref!, provider, model, input_tokens, output_tokens, price_version, cost? | Per-call accounting |
| ai_insights | businesses | category, title, description, priority, evidence, period, action, chart, generated_at | Scoped evidence for generated observations |
| insight_states | ai_insights business_members | insight_id + member_id!, read_at?, saved_at?, dismissed_at? | Private member state |
| recommendations | branches products | kind, evidence, suggested_quantity?, generated_at | Explainable action for a SKU |
| anomaly_alerts | branches | kind, severity, reason, evidence, occurred_at, action, review_status | Human review queue |
| report_schedules | business_members | kind, filters, rule, timezone, next_at, enabled | Owner grants determine recurrence scope |
| reports | business_members report_schedules? | run_key!, kind, filters, format, status, artifact_ref?, expires_at? | Manual or scheduled generation |
| automation_rules | business_members | name!, trigger, conditions, channels, enabled | Authorized triggers |
| job_runs | automation_rules? report_schedules? | run_key!, status, attempt, next_retry_at?, error_code? | Records execution and retry state |
| notifications | business_members job_runs? | dedup_key!, channel, payload_ref, status, delivered_at?, read_at? | One recipient and channel per delivery |
| dashboard_widgets | business_members | position, chart_spec, filters, version | Save validated configuration and recompute on read |

## Implemented subset through 0004

The ERD is the target design. The executable subset lives in backend/app/models/{identity,commerce,assistant}. Revision 0002 owns identity, membership, role and grant tables. Revision 0003 adds retail facts, category expenses, purchase receipts, stock deltas and coverage. Revision 0004 owns threads, paired question/answer records, usage and widget plans. UUID values use 36-character strings, time audit fields are time-zone aware and demo transactions are already assigned a local business date and hour. One payment per receipt and one refund per line are supported. Current inventory is computed by replaying movements. Before real imports, extend to split settlements, multiple partial returns, import identities, exchange rates and finer-grained coverage. Never edit a shipped revision's schema in place.
