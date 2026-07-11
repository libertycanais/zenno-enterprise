# B4 — Shared Packages & Runtime Wiring Report

> **PR:** PR-005 — B.4 Shared Packages & Runtime Wiring · **Branch:** `feat/b4-shared-packages-runtime-wiring` · **Date:** 2026-07-11
> **Result:** ✅ Complete. Quality Gate green (71 tests); real DB-backed idempotency wired into the queue worker (stub removed); RLS 8/8 preserved; both Workers bundle.

## 1. Executive summary

Extracted the approved shared-package boundaries and connected the B.3 PostgreSQL-backed idempotency to the Cloudflare queue runtime. Eight packages (the seven listed + the **Baseline-approved `@zenno/database`**, ADR-Z003) now own the cross-runtime contracts and the Drizzle implementation. `apps/workers` no longer uses a stub — it wires the real `@zenno/database` idempotency acceptor through the tenant transaction boundary (RLS applied), with **no `apps/workers → apps/api` import**. Duplicated loggers/config/tenant-context are unified. Compile-time boundaries are enforced via package `exports` (deep-import block) + workspace deps (app-import block) + an 18-assertion fitness suite.

## 2. Pre-flight result

✅ PR-004 CI green → merged (`main` `3a9e901`). Working tree clean. Re-read Freeze docs, ADRs (monorepo/runtime/tenant/envelope/providers/packages), B2/B3 reports, and the B.2/B.3 implementation.

## 3. PR-004 merge confirmation

PR-004 merged into `main` (`3a9e901`). Branch created from updated `main`.

## 4. Architecture Freeze compatibility

`docs/architecture/**` untouched (fitness-asserted). No approved ADR modified. **Architectural decision surfaced & CTO-approved:** the B.4 directive framed seven packages, but the frozen Baseline (Part IV + §Database + **ADR-Z003** + the B.3 roadmap row) mandates a **nine-package model including `packages/database`** as the home for the isolated Drizzle implementation. The seven-package model cannot host the DB implementation without violating package responsibility (security ≠ DB execution). Per the STOP-and-report directive and AI Collaboration Policy (Z-025), this was surfaced and the CTO explicitly approved using the Baseline-approved `@zenno/database` — **not an unapproved eighth package**.

## 5. Extraction strategy

Move only what B.2/B.3 already justified; no speculative abstractions (Build Less). Canonical cross-runtime contracts → the lowest package that owns them; the Drizzle engine → `@zenno/database`; test infra → `@zenno/testing`. Each app keeps its own runtime-specific env schema and calls the shared `parseEnv` primitive. Superseded duplicates deleted; one canonical owner per contract.

## 6. Package ownership matrix

| Package            | Owns                                                                                                                      | Depends on (@zenno + ext)                                      |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `@zenno/types`     | Canonical envelope (schema+type), **schema version authority**, acceptance/error/source types                             | zod                                                            |
| `@zenno/utils`     | `isUuid` (minimal; intentionally thin)                                                                                    | —                                                              |
| `@zenno/shared`    | Structured logger + **redaction**                                                                                         | —                                                              |
| `@zenno/config`    | `parseEnv` (fail-fast, safe errors), `ConfigError`                                                                        | zod                                                            |
| `@zenno/providers` | `IdempotencyAcceptor` **interface**                                                                                       | types                                                          |
| `@zenno/security`  | `TenantContext` + `validateTenantContext` (contract only, no DB)                                                          | types, utils                                                   |
| `@zenno/database`  | Drizzle client, tenant transaction boundary, `recordEvent`, RLS contracts, schema, readiness, **DB idempotency acceptor** | config, types, security, providers, drizzle-orm, postgres, zod |
| `@zenno/testing`   | PGlite RLS harness + fixtures (test infra only)                                                                           | types, database, pglite, drizzle-orm                           |

## 7. @zenno/types public API

`SUPPORTED_SCHEMA_VERSION`, `messageEnvelopeSchema`, `tenantRefSchema`, `principalSchema`, `MessageEnvelope`, `AcceptanceOutcome`, `EnvelopeErrorCode`, `TenantSource`. (Zod schema included because runtime validation must travel with this contract — the CTO-noted exception.)

## 8. @zenno/shared public API

`createLogger`, `redact`, `Logger`, `LoggerContext`, `LogFields`, `Severity`.

## 9. @zenno/security public API

`validateTenantContext`, `TenantContextError`, `TenantContext`. Security contract only — **no PostgreSQL execution** (kept separate from `@zenno/database` per the directive).

## 10. @zenno/providers public API

`IdempotencyAcceptor` interface. Minimal — no external provider implementations (future phases).

## 11. @zenno/config public API

`parseEnv`, `ConfigError`. Primitive only; **no global config object** — each deployable owns its schema.

## 12. @zenno/utils public API

`isUuid`. Intentionally minimal (documented in the package): only genuinely reused, dependency-free helpers.

## 13. @zenno/testing public API

`createTestDatabase`, `WORKSPACE_A`, `WORKSPACE_B`, `FIXTURE_TABLE`, `TestDatabase`, `validEnvelope`. Never imported by production runtime source (fitness-asserted).

## 14. Package dependency graph

```mermaid
graph LR
  types --> providers
  types --> security
  utils --> security
  types --> database
  security --> database
  providers --> database
  config --> database
  types --> testing
  database --> testing
  config --> api
  shared --> api
  config --> workers
  shared --> workers
  types --> workers
  providers --> workers
  database --> workers
```

Arrows point to the dependent. Acyclic (fitness-verified). `web` depends on no @zenno package (unchanged shell).

## 15. Import boundary enforcement

Three layers (strongest practical, no heavy framework): (1) **package `exports: { ".": "./src/index.ts" }`** → deep imports (`@zenno/x/src/internal`) fail to resolve; (2) **pnpm workspace deps** → a package/app can only import what it declares, so packages cannot import apps; (3) **fitness suite** (18 assertions) scans source for app-to-app imports, shared→app imports, `@zenno/testing` in production, deep `@zenno/*` imports, and verifies an acyclic package graph.

## 16. Runtime isolation result

The three deployables remain independent. `apps/api` → `@zenno/{config,shared}`. `apps/workers` → `@zenno/{config,database,providers,shared,types}`. `apps/web` unchanged. **No `apps/*→apps/*` imports** (fitness-asserted). All cross-runtime contracts travel through `@zenno/*`.

## 17. Canonical envelope ownership

Single owner: **`@zenno/types`** (`messageEnvelopeSchema` + `MessageEnvelope`). Fitness asserts exactly one `export const messageEnvelopeSchema`, in `packages/types`. Runtime verification (`verifyEnvelope`, error classification) stays in `apps/workers` (implementation-specific).

## 18. Schema version ownership

Single authority: **`@zenno/types`** `SUPPORTED_SCHEMA_VERSION`. Fitness asserts exactly one declaration, in `packages/types`.

## 19. Tenant context ownership

**`@zenno/security`** owns `TenantContext` + `validateTenantContext` (validation contract). `@zenno/database` consumes it for the transaction boundary — DB execution and security contract are separate concerns.

## 20. Config ownership

**`@zenno/config`** owns `parseEnv` + `ConfigError`. Each deployable/package owns its own schema (`apps/api`, `apps/workers`, `@zenno/database` DATABASE_URL). No centralized global config.

## 21. Logging/redaction ownership

**`@zenno/shared`** owns the single canonical `createLogger` + `redact`. The B.2/B.3 duplicated per-app loggers were removed.

## 22. DB runtime wiring

`apps/workers/src/index.ts` (queue handler): `loadDatabaseConfig(env)` → `createDatabase()` → `createDatabaseIdempotencyAcceptor(handle.db)` → `processBatch(batch, env, { acceptor, logger })` → `handle.close()` in `finally`. The stub acceptor is removed (fitness-asserted absent). The consumer depends only on the `@zenno/providers` `IdempotencyAcceptor` interface; the concrete impl lives in `@zenno/database`.

## 23. Worker Postgres connection lifecycle

A short-lived connection is created **per batch** and closed after processing (`sql.end`). `prepare: false` (Supabase transaction pooler). **No persistent process-local pool, no global mutable client, not tied to tenant context** — tenant context is explicit and transaction-local. `nodejs_compat` enabled for postgres.js.

## 24. Tenant transaction flow

Unchanged and preserved: validate tenant context → open transaction → `select app.set_tenant_context($1::uuid)` (transaction-local) → protected operation → commit/rollback. No session-global `set_config`; no `WHERE`-only isolation. The DB idempotency operation executes through `withTenantTransaction` (fitness-asserted).

## 25. Runtime idempotency flow

Verified envelope → explicit `TenantContext { workspaceId: tenantRef.workspaceId, requestId: correlationId, source: "queue" }` → `recordEvent` (tenant transaction → savepoint INSERT) → `accepted` | `duplicate`. Database `(workspace_id, event_id)` uniqueness is authoritative.

## 26. Queue acceptance flow

Accepted → `onAccepted` seam (B.4/B.5); duplicate → ack safely (seam not invoked); malformed/unsupported → poison (logged, ack, no retry); transient DB failure → `retry()`. No business handler, no domain dispatch. (Proven by 5 consumer tests.)

## 27. Environment/secrets requirements

`apps/workers` requires `DATABASE_URL` at runtime — **secret-driven**, set via `wrangler secret put DATABASE_URL` (Supabase transaction-pooler string). Never committed; **not** in `[vars]`. Validated fail-fast by `@zenno/database`/`@zenno/config`; errors never reveal the URL. `wrangler.toml` documents the expected secret.

## 28. Tests added

Total **71 (was 62)**. New/relocated: `@zenno/testing` (RLS 8, transaction 4, idempotency 3, readiness 2), `@zenno/database` (db config 4), `@zenno/security` (tenant-context 4), `@zenno/config` (parseEnv 3), `@zenno/shared` (redaction 1); `apps/workers` consumer +1 (unsupported-version poison); fitness expanded to **18** assertions. All B.3 behavior preserved.

## 29. RLS harness result

**8/8 isolation cases pass** (relocated to `@zenno/testing`, same canonical contracts from `@zenno/database`, non-superuser `app_tenant` role). Read/update/delete/insert isolation, missing/malformed fail-closed, no cross-transaction leak.

## 30. Architecture fitness result

✅ All 18 assertions pass: (1-6) no Prisma/Redis/BullMQ/NestJS/Liberty, no business modules; (7) no app-to-app imports; (8) no shared→app imports; (9) no production `@zenno/testing`; (10) no deep `@zenno/*` imports; (11) acyclic package graph; (12) one canonical envelope; (13) one schema-version authority; (14) DB acceptor wired; (15) stub absent; (16) tenant boundary mandatory; (17) transaction-local RLS contract present; (18) Freeze docs untouched.

## 31. Quality Gate results

| Check            | Result                  |
| ---------------- | ----------------------- |
| `pnpm lint`      | ✅ exit 0               |
| `pnpm typecheck` | ✅ exit 0 (11 projects) |
| `pnpm test`      | ✅ 71 passed / 18 files |
| `pnpm build`     | ✅ all apps             |

## 32. Wrangler dry-run results

- `apps/api`: ✅ **193.22 KiB** (unchanged — no DB in the running api Worker).
- `apps/workers`: ✅ **467.10 KiB** (real DB wiring, `nodejs_compat`).

## 33. Worker bundle size delta

- Previous (B.3): **128.90 KiB**
- B.4: **467.10 KiB**
- Delta: **+338.20 KiB**
- Primary cause: the **postgres.js driver + Drizzle** (`drizzle-orm/postgres-js`) are now bundled into the worker to enforce real DB-backed idempotency (previously the worker used a stub and carried no DB driver).

## 34. Files created

8 packages: `packages/{types,utils,shared,config,providers,security,database,testing}/**` (package.json, tsconfig, src, tests) + `packages/database/drizzle.config.ts` + this report.

## 35. Files modified

`apps/api/{package.json, src/config/env.ts, src/config/errors.ts, src/app/types.ts, src/http/request-context.ts, test/config.test.ts}`; `apps/workers/{package.json, wrangler.toml, src/config.ts, src/consumer.ts, src/index.ts, src/verify.ts, test/consumer.test.ts, test/verify.test.ts}`; `vitest.workspace.ts`; `tests/fitness/architecture.test.ts`; `pnpm-lock.yaml`.

## 36. Removed duplicated contracts/stubs

Deleted: `apps/api/src/db/**` + `apps/api/test/db/**` (→ `@zenno/database` + `@zenno/testing`); `apps/api/src/observability/logger.ts` + `apps/api/test/logger.test.ts` (→ `@zenno/shared`); `apps/api/drizzle.config.ts` (→ `@zenno/database`); `apps/workers/src/logger.ts` (→ `@zenno/shared`); `apps/workers/src/envelope.ts` (→ `@zenno/types`); `apps/workers/test/{envelope.test.ts, fixtures.ts}`; and the **B.3 stub idempotency acceptor** in `apps/workers/src/index.ts`. No parallel canonical definitions remain.

## 37. Risks

- **R1 — Live Supabase runtime still not exercised**; postgres.js Workers-bundling validated (467 KiB dry-run), runtime deferred to deploy. Fallback: Hyperdrive + node-postgres (isolated). _Medium._
- **R2 — Worker bundle grew to 467 KiB** (well within Workers limits; gzip 90 KiB). Watch as more is added. _Low._
- **R3 — Per-batch DB connection** creation cost; acceptable for the pooler; revisit if batch throughput demands connection reuse across batches (bounded by Worker lifetime). _Low._
- **R4 — Boundary enforcement is exports + workspace-deps + fitness tests**, not a dependency-graph framework (per directive). Strong but not a formal cruiser. _Low._
- **R5 — Wrangler v3** (v4 available); **branch protection** on `main` still off. _Low/Medium._

## 38. Warnings

- `DATABASE_URL` must be configured as a Cloudflare **secret** before the workers deploy processes events; without it the handler fails fast (safe) rather than silently skipping idempotency.
- `apps/api` intentionally does **not** bundle the DB driver (Build Less); persistence readiness at the api edge is deferred until the api needs DB.

## 39. Explicitly deferred next-phase work

Concrete external providers (Google/Meta/WhatsApp/Stripe/Supabase Auth/AI) — future phases; tenant-token **cryptographic** verification; real infrastructure migrations for `app.set_tenant_context`/`infra.idempotency_keys`/RLS; Tenant Locator + cells (Z-013); `@zenno/ui` design system (B.5); wiring `databasePing` into `/ready`; connection reuse optimization.

## Status

**PR-005 complete. STOP for CTO approval.** No product domains. Liberty Tracker untouched (work in the `zenno-enterprise` clone). Do not merge PR-005; do not start the next phase.
