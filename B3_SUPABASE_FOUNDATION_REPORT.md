# B3 — Supabase Foundation Report

> **PR:** PR-004 — B.3 Supabase Foundation · **Branch:** `feat/b3-supabase-foundation` · **Date:** 2026-07-11
> **Result:** ✅ Complete. Quality Gate green; both Workers bundle; the 8-case RLS harness and tenant-aware idempotency are proven against a real Postgres engine (PGlite).

## 1. Executive summary

Establishes the persistence and tenant-isolation foundation: Drizzle over postgres.js against the Supabase transaction pooler; a request-scoped tenant-context contract; the `app.set_tenant_context` PostgreSQL contract (transaction-local); a canonical RLS policy proven by a reusable harness (8 isolation cases); a PostgreSQL-backed, tenant-aware idempotency boundary `(workspace_id, event_id)`; and a **verified** queue-envelope boundary with explicit error classification wired into the queue consumer via an idempotency acceptance seam. Infrastructure contracts only — **no product domains, no product tables, no product migrations.**

## 2. Pre-flight result

✅ PR-003 CI green → merged. `main` at `0cfa929` → after merge of this branch's base. Working tree clean. Freeze docs present (11). ADR anchors Z-001/Z-005/Z-008/Z-011 confirmed. `B2_CLOUD_INFRASTRUCTURE_REPORT.md` present. B.3 extends the approved cloud runtime foundation (apps/api, apps/workers). No Freeze/main disagreement.

## 3. PR-003 merge confirmation

PR-003 merged into `main` (merge commit prior to branching). Branch `feat/b3-supabase-foundation` created from updated `main`.

## 4. Architecture Freeze compatibility

`docs/architecture/**` untouched (verified by fitness test + git). No approved ADR modified. No Baseline rewrite. One **infrastructure-contract refinement** is surfaced (not silently changed): idempotency uniqueness is `(workspace_id, event_id)` per the explicit B.3 directive, realizing Baseline A1's tenant-aware idempotency intent (A1 phrased it as `processed_messages(consumer, message_id)`). If the CTO deems this architecturally significant, a superseding ADR can be recorded; it was not applied unilaterally to the frozen log.

## 5. Database driver decision

**Drizzle ORM + postgres.js** (`drizzle-orm/postgres-js`) against the **Supabase transaction pooler (Supavisor)** with `prepare: false`. Rationale: supports real SQL transactions with transaction-local `set_config` (required for RLS re-entry), and it **bundles under Cloudflare Workers** (validated — §6). Repository code is driver-agnostic (typed against a minimal structural interface), so the test driver (PGlite) and a future swap (Hyperdrive + node-postgres) need no repository changes. No Prisma, no Redis.

## 6. Cloudflare runtime compatibility analysis

A wrangler bundle probe (temporary entry importing `createDatabase`, `compatibility_flags = ["nodejs_compat"]`) **bundled successfully**: `Total Upload 286.98 KiB / gzip 61.01 KiB`, exit 0. Conclusion: postgres.js + Drizzle are Workers-bundle-compatible with `nodejs_compat`. The DB client is **not** wired into either running Worker in B.3 (Build Less), so the committed `apps/api`/`apps/workers` dry-runs are unchanged (193 / 128.9 KiB). **Deferred verification:** runtime behavior against a live Supabase pooler from a deployed Worker cannot be exercised in this sandbox; if postgres.js proves incompatible at deploy, the isolated client swaps to **Hyperdrive + node-postgres** with no repository changes. No conflict found → did not STOP.

## 7. Supabase connection model

Transaction-mode pooler (Supavisor, port 6543). `prepare: false` (pooler requirement). **No persistent process-local pool** — connections are created within request scope and closed (`max: 1`, `sql.end`); Workers are stateless/ephemeral. Transaction limitations: session-level features and cross-statement session state are unavailable; tenancy is therefore set **transaction-locally** inside each explicit transaction (which the pooler keeps on one backend for the transaction's lifetime). Supabase compatibility: standard Postgres 16; RLS + `set_config` + custom GUCs supported.

## 8. Drizzle configuration

`apps/api/drizzle.config.ts`: dialect `postgresql`, `schema: ./src/db/schema.ts` (explicit discovery), `out: ./drizzle/migrations` (explicit output), `dbCredentials.url` from `process.env.DATABASE_URL` (never committed). **No product migrations generated.** The only schema object is the infrastructure idempotency ledger (§15).

## 9. Tenant context design

`TenantContext { workspaceId, requestId, actorId?, source }` (`src/db/tenant-context.ts`). `validateTenantContext` rejects empty/whitespace/malformed `workspaceId` (must be UUID) and missing `requestId` — **fails closed, never substitutes a default**. Request-scoped and explicit; **no global mutable variable, no process-level singleton** (enforced by a fitness test).

## 10. set_tenant_context contract

```sql
create or replace function app.set_tenant_context(workspace_id uuid)
returns void language sql as $$
  select set_config('app.workspace_id', workspace_id::text, true);
$$;
```

**Security reason for transaction-local (`is_local => true`):** on the transaction pooler a physical connection is shared across tenants; a session-global tenant setting could leak between tenants. Transaction-local scope confines the value to the current transaction and cannot bleed into another (proven by RLS case 8). Canonical SQL lives in `src/db/contracts.ts`.

## 11. RLS canonical policy

```sql
alter table <t> enable row level security;
alter table <t> force row level security;
create policy tenant_isolation on <t>
  using (workspace_id = current_setting('app.workspace_id', true)::uuid)
  with check (workspace_id = current_setting('app.workspace_id', true)::uuid);
```

Reused for every tenant table via `tenantIsolationPolicySql(table)`. Repository code is never a substitute for RLS (fitness-asserted).

## 12. RLS harness results

`apps/api/test/db/harness.ts` (PGlite) applies the **same** canonical contracts and runs as a **non-superuser role** (`app_tenant`) — superusers bypass RLS, so testing as a non-superuser mirrors production. All 8 cases pass:

| #   | Case                                          | Result |
| --- | --------------------------------------------- | ------ |
| 1   | A reads A rows                                | ✅     |
| 2   | A cannot read B rows                          | ✅     |
| 3   | A cannot update B rows (0 rows)               | ✅     |
| 4   | A cannot delete B rows (0 rows)               | ✅     |
| 5   | A cannot insert claiming B (policy violation) | ✅     |
| 6   | missing context fails closed                  | ✅     |
| 7   | malformed context fails closed                | ✅     |
| 8   | context does not leak across transactions     | ✅     |

## 13. Repository boundary

`TenantRepository` (`src/db/repository.ts`) — **no generic CRUD, no `BaseRepository<T>` magic**. It exposes only a protected `withTenant(context, work)` that runs inside `withTenantTransaction`, making tenant-scoped, RLS-applied access the only convenient path and unsafe direct access structurally discouraged.

## 14. Transaction model

`withTenantTransaction(db, context, callback, logger?)` (`src/db/transaction.ts`): (1) validate context (fail closed) → (2) open transaction → (3) `select app.set_tenant_context($1::uuid)` (transaction-local) → (4) run callback → (5) commit / rollback on failure. **No automatic retry.** Structured error logging (`tenant_transaction_failed` with workspaceId/requestId, no secrets). Proven: context set before callback, transaction-local, no leak, rollback+rethrow (4 tests).

## 15. Idempotency design

Table `infra.idempotency_keys(workspace_id uuid, event_id uuid, created_at, primary key(workspace_id, event_id))` — **justified**: tenant-aware event idempotency must be enforced by the database (concurrency authority) and is reused by every future consumer, not domain-specific. `recordEvent(db, context, eventId)` attempts the insert inside a **savepoint**; a unique violation resolves to `duplicate` without aborting the outer transaction; success is `accepted`. The **database is the final concurrency authority** — no in-memory Set/Map, no Redis. Proven: first accepted, duplicate detected, same eventId in different workspaces both accepted, and **concurrent duplicates → exactly one accepted** (5 assertions across 3 tests).

## 16. Envelope verification flow

`verifyEnvelope(input)` (`apps/workers/src/verify.ts`) promotes the B.2 envelope from contract-only to verified: checks schema version (`SUPPORTED_SCHEMA_VERSION = 1`), eventId (uuid), workspace identity (tenantRef), occurredAt/timestamps, correlation id, and payload-shape boundary. Explicit error classification: `malformed | unsupported_schema_version | missing_tenant_identity | invalid_identifier | invalid_timestamp`, each mapped to a **safe generic message** (no stack traces, no secrets, no payload semantics). 7 tests.

## 17. Queue integration boundary

`processBatch(batch, env, { acceptor, logger?, onAccepted? })`: **verify → tenant identity (in verified envelope) → idempotency acceptor → acceptance result.** Accepted (non-duplicate) events invoke the **`onAccepted` infrastructure seam** (for B.4/B.5); duplicates are acked safely (seam not invoked); malformed/unsupported are logged and acked as poison (B.2 retry/DLQ classification — never silently swallowed); transient acceptor failures (`RetryableError`) `retry()`. The DB-backed acceptor (bridging to `recordEvent`) is wired via the shared package in B.4 to avoid app→app coupling; B.3 wires a foundation stub acceptor and proves the flow with fakes. 4 consumer tests.

## 18. Observability changes

Consumer emits `event_processed` / `event_failed` / `envelope_rejected` with safe identifiers (`workspaceId`, `eventId`, `schemaVersion`, `correlationId`, `outcome`, `latencyMs`); the tenant transaction logs `tenant_transaction_failed`. B.2 redaction guarantees preserved (never logs DATABASE_URL, service-role key, JWT, authorization headers, raw secrets, or full sensitive payloads). `databasePing` provides a persistence readiness probe (returns false, never throws).

## 19. Tests added

**apps/api (25):** RLS harness (8), transaction (4), idempotency (3), tenant-context (4), db config (4), db readiness (2). **apps/workers (+):** envelope verification (7), consumer boundary (4, updated), envelope parse (3, updated). **fitness (+3):** no global mutable tenant context; repository/idempotency use the approved boundary; canonical RLS + transaction-local contract present. **Total workspace: 62 passed / 18 files.**

## 20. Architecture fitness results

✅ All pass. B.2 checks (no Redis/BullMQ/Prisma/NestJS deps or imports; no Liberty; no business modules; frozen baseline present) + B.3 checks (no global mutable tenant/workspace state; repository & idempotency route through `withTenantTransaction`; canonical RLS policy + transaction-local `set_config` present).

## 21. Quality Gate results

| Check            | Result                                                 |
| ---------------- | ------------------------------------------------------ |
| `pnpm lint`      | ✅ exit 0                                              |
| `pnpm typecheck` | ✅ exit 0 (root + api + workers; web via `next build`) |
| `pnpm test`      | ✅ 62 passed / 18 files                                |
| `pnpm build`     | ✅ api/workers tsc + web `next build`                  |

No tests bypassed, no lint rules weakened, no fitness assertions deleted.

## 22. Wrangler dry-run results

- `apps/api`: ✅ bundles, `193.08 KiB` (DB client intentionally not in the running Worker).
- `apps/workers`: ✅ bundles, `128.90 KiB`.
- DB adapter bundle probe (postgres.js + Drizzle + `nodejs_compat`): ✅ `286.98 KiB`.

## 23. Files created

`apps/api/src/db/{config,client,contracts,tenant-context,transaction,schema,idempotency,repository,readiness}.ts`; `apps/api/drizzle.config.ts`; `apps/api/test/db/{harness,rls,tenant-context,transaction,idempotency,config,readiness}.test.ts`; `apps/workers/src/verify.ts`; `apps/workers/test/verify.test.ts`; this report.

## 24. Files modified

`apps/api/package.json` (drizzle-orm, postgres, @electric-sql/pglite, drizzle-kit); `apps/workers/src/{envelope,consumer,index}.ts`; `apps/workers/test/{consumer,envelope,fixtures}.ts`; `tests/fitness/architecture.test.ts`; `eslint.config.mjs` (ignore generated `next-env.d.ts`); `pnpm-lock.yaml`.

## 25. Risks

- **R1 — Live Supabase runtime not exercised.** postgres.js Workers-bundling is validated (probe); runtime against a live pooler is deferred to a deploy environment. Fallback: Hyperdrive + node-postgres (isolated swap). _Medium._
- **R2 — `client.ts` is not unit-tested** (needs a live DB). Its logic is thin and bundle-validated. _Low._
- **R3 — PGlite ≠ Supabase exactly.** PGlite is Postgres 16 (WASM); RLS/`set_config`/savepoints match, but pooler-specific behavior is not modeled. _Low._
- **R4 — Wrangler v3** (v4 available). _Low._
- **R5 — Branch protection on `main`** still not enabled. _Medium._

## 26. Warnings

- The DB-backed idempotency acceptor is **not yet wired** into the running queue Worker (stub acceptor in B.3); real wiring is B.4 (shared package). Until then, the deployed consumer does not enforce idempotency at runtime — this is intended phase sequencing, called out explicitly.
- Idempotency uniqueness `(workspace_id, event_id)` refines Baseline A1's wording — surfaced for CTO awareness (§4).

## 27. Explicitly deferred B.4 work

- Extract shared `@zenno/database`, `@zenno/shared`, `@zenno/security` packages; wire the DB-backed idempotency acceptor into `apps/workers` (removing the stub).
- Tenant-token **cryptographic** verification + RLS re-entry via `set_tenant_context` from the worker connection role (A1 full).
- Real infrastructure migration for `app.set_tenant_context`, `infra.idempotency_keys`, and RLS policies (deploy/migration phase).
- Wire `databasePing` into `/ready` when the DB is bound at the edge.
- Product domains, product tables, product migrations, dashboards — their own authorized phases.

## Status

**PR-004 complete. STOP for CTO approval.** No product domains, no product migrations. Liberty Tracker untouched (work in the `zenno-enterprise` clone). Do not merge PR-004; do not start B.4.
