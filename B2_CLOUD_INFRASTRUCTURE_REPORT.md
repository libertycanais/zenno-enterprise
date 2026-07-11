# B2 — Cloud Infrastructure Report

> **PR:** PR-003 — B.2 Cloud Infrastructure · **Branch:** `feat/b2-cloud-infrastructure` · **Date:** 2026-07-11
> **Result:** ✅ Complete. Quality Gate green (lint · typecheck · test · build); both Workers bundle via `wrangler --dry-run`.

## Executive summary

Establishes the edge execution environment for Zenno Enterprise: a Hono API Worker (`apps/api`) with health/readiness and the full request-runtime foundation (config validation, structured logging, correlation IDs, security headers, CORS foundation, centralized error boundary); a Cloudflare Queues consumer Worker (`apps/workers`) with the message-envelope contract, retry classification and DLQ configuration; and a neutral Next.js 15 engineering shell (`apps/web`). No business functionality, no database, no Supabase, no auth, no providers. All infrastructure is app-local (shared packages are B.4). Cloudflare-native primitives preferred; no Redis/BullMQ/stateful singletons.

## Files created

**apps/api (Hono + Workers)**

- `package.json`, `tsconfig.json`, `wrangler.toml`
- `src/index.ts` (fetch entry), `src/app/create-app.ts` (factory), `src/app/types.ts`
- `src/config/env.ts` (Zod config + typed `Env`), `src/config/errors.ts`
- `src/http/request-context.ts`, `security-headers.ts`, `cors.ts`, `error.ts`
- `src/observability/logger.ts` (structured JSON + redaction), `readiness.ts`
- `test/`: health, ready, error, request-context, config, logger (9 tests)

**apps/workers (Queues consumer)**

- `package.json`, `tsconfig.json`, `wrangler.toml` (consumer + DLQ)
- `src/index.ts` (queue entry), `src/consumer.ts`, `src/envelope.ts` (Zod envelope contract), `src/retry.ts`, `src/config.ts`, `src/logger.ts`
- `test/`: envelope, retry, consumer, fixtures (8 tests)

**apps/web (Next.js 15 shell)**

- `package.json`, `next.config.mjs`, `tsconfig.json`, `postcss.config.mjs`, `tailwind.config.ts`
- `app/layout.tsx`, `app/page.tsx`, `app/globals.css`

**Architecture fitness**

- `tests/fitness/architecture.test.ts` (5 checks)

**Orchestration**

- `vitest.workspace.ts` (per-project test roots)

## Files modified

- `package.json` — `typecheck`/`build` now orchestrate per package via `pnpm -r` (see Decision D1)
- `eslint.config.mjs` — `no-unused-vars` ignores `^_` and rest-siblings
- `.gitignore` — ignore `next-env.d.ts` (Next-generated)
- `pnpm-lock.yaml` — new dependencies
- **Deleted** `vitest.config.ts` — superseded by `vitest.workspace.ts`

`docs/architecture/**` (frozen) untouched. No approved ADR modified.

## Runtime topology

```mermaid
graph LR
  Client["Client / dashboard"] -->|HTTPS| API["apps/api (Hono Worker)\nGET /health · GET /ready"]
  Producer["(future producer)"] -.enqueue.-> Q[["Cloudflare Queue: zenno-events"]]
  Q --> WK["apps/workers (Queue consumer Worker)"]
  WK -.exhausted/poison.-> DLQ[["zenno-events-dlq"]]
  WEB["apps/web (Next.js 15 shell)"]
  subgraph Edge["Cloudflare (stateless, ephemeral)"]
    API
    WK
    WEB
  end
```

Three independent deployables. No cross-runtime coupling yet; the producer that publishes to `zenno-events` arrives with the ingestion pipeline in a later phase.

## apps/api architecture

Hono application factory (`createApp`) wires, in order: security headers → CORS foundation → request context (Zod config load, request/correlation IDs, scoped logger) → routes → centralized `onError`. `GET /health` reports runtime status; `GET /ready` evaluates an explicit (empty) readiness-check set — no invented dependency probes. Typed Cloudflare `Env`. Worker entry is a `satisfies ExportedHandler<Env>` fetch handler.

## apps/workers architecture

`ExportedHandler.queue` entry delegates to a testable `processBatch`. Each message: validate against the **envelope contract** (Baseline A1 / Z-011) → on invalid, ack as poison (no retry) → on valid, handle (B.2 no-op: correlate + log) + ack → on failure, `classifyFailure` decides `retry` vs `dead-letter`. Tenant-token _verification_/RLS re-entry is explicitly deferred to B.3 (contract only here). No custom workflow engine (Cloudflare Workflows is the approved future primitive, Z-017).

## apps/web foundation

Next.js 15 + React 19 App Router, Tailwind wired (postcss + config + globals). A single neutral page exposes environment + render timestamp. Intentionally minimal — final product UX/UI is delivered separately; no business screens, no design system.

## Cloudflare bindings

| Worker         | Bindings (B.2)                                                                                                               |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `apps/api`     | Vars: `ENVIRONMENT`, `SERVICE_NAME`, `LOG_LEVEL`. No resource bindings (none needed yet).                                    |
| `apps/workers` | Queue consumer `zenno-events` (batch 10, timeout 5s, max_retries 5) + `dead_letter_queue = zenno-events-dlq`. Vars as above. |

No KV, Durable Objects, or Workflows declared — none are required by B.2 (Build Less; no unused infrastructure).

## Queue foundation

Envelope contract (`messageId`, `deliveryId`, `producedAt`, `expiresAt`, `nonce`, `correlationId`, `causationId`, `tenantRef{org,workspace,region,cell}`, `principal`, `tenantToken`, `event{name,version,payload}`), Zod-validated; retry classification (`RetryableError`/`PermanentError`/unknown→retry); DLQ via native queue config. Idempotency store, tenant-token verification, and RLS re-entry are B.3.

## Observability foundation

Per-request structured JSON logs: `timestamp`, `severity`, `service`, `environment`, `requestId`/`correlationId` (api) or `messageId`/`correlationId` (workers), message + fields. Sensitive fields redacted before serialization. No in-memory metrics, no Redis, no singletons — created per request/batch (stateless-safe).

## Security foundation

Security headers on every response; centralized error boundary with safe serialization (no stack/detail leak unless `AppError.expose`); secret redaction in logs; strict runtime config parsing (fail-fast); no secrets in client bundles; no service-role credentials; no committed secrets (`.env.example` documents names only).

## Architecture fitness tests

`tests/fitness/architecture.test.ts` asserts: (1) no forbidden deps (redis/ioredis/bullmq/prisma/@nestjs) in any manifest; (2) no forbidden imports and no Liberty dependency in `apps/**/src`,`packages/**/src`; (3) no business-module implementations; (4) frozen baseline docs present. All pass.

## Toolchain versions

Node v24.18.0 · pnpm 9.15.9 (pinned `pnpm@9.15.4`) · TypeScript 5.9.3 · Hono 4.12.29 · Zod 3.24.x · Next 15.5.20 · React 19 · @cloudflare/workers-types 4.x · Wrangler 3.95.x · Vitest 2.1.9. Exact versions in `pnpm-lock.yaml`.

## Quality Gate results

| Check                               | Result                                                            |
| ----------------------------------- | ----------------------------------------------------------------- |
| `pnpm lint`                         | ✅ exit 0                                                         |
| `pnpm typecheck`                    | ✅ exit 0 (root + api + workers; web typechecked by `next build`) |
| `pnpm test`                         | ✅ 25 passed / 11 files                                           |
| `pnpm build`                        | ✅ api+workers tsc, web `next build` compiled (3 pages)           |
| `wrangler --dry-run` (api, workers) | ✅ both bundle (193 / 127 KiB)                                    |

Verified from a clean state in CI order (typecheck → build).

## CI results

`.github/workflows/ci.yml` runs the same four steps on the PR. Result reported with the PR (expected pass — identical commands, Linux runner where Turbo is also available).

## Decisions taken

- **D1 — Quality-gate orchestration via `pnpm -r`.** Turborepo remains the declared build system (ADR Z-008; `turbo.json` retained), but the Turbo **native binary segfaults (SIGILL, exit 132)** in the current build sandbox — `turbo --version` itself crashes. Scripts orchestrate per-package tasks with `pnpm -r --if-present run …`, which is green in every environment. Turbo can still be used where its binary is supported (e.g., CI). _Implementation/environment detail — no architecture change, no ADR._
- **D2 — Infrastructure is app-local in B.2.** Loggers/config/envelope live inside each app (minor duplication between api and workers) rather than in `packages/*`; they are promoted to shared packages in **B.4**. Respects phase boundaries + Build Less.
- **D3 — `next-env.d.ts` gitignored; web typechecked by `next build`.** Next regenerates `next-env.d.ts` to reference build artifacts; committing it would break the pre-build `typecheck` step. Web type safety is enforced during `next build` (standard Next practice).
- **D4 — `/ready` ships an empty readiness set.** No fake dependency probes; the readiness architecture is present and extended as real dependencies arrive (B.3+).

## ADRs referenced

Implements/honors: **Z-001** (Hono + Workers, stateless edge), **Z-005** (Cloudflare Queues + separate consumer), **Z-008** (pnpm + Turborepo monorepo), **Z-011** (tenant-aware envelope contract — shape only), **Z-012** (no PII to anything; N/A here), **Z-017** (no custom workflow engine — Workflows is future), **Z-021** (consistency tiers — documented), **Z-023–Z-027** (governance/engineering principles). **No new ADR** (no new architectural decision).

## Risks

- **R1 — Turbo binary unusable in the sandbox.** Mitigated by `pnpm -r` orchestration (D1); revisit Turbo in CI. _Low._
- **R2 — Wrangler v3 (v4 available).** Dry-run validates on v3; Wrangler warns to upgrade. Recommend bumping to v4 in a focused change. _Low._
- **R3 — Logger/config duplication (api vs workers).** Intentional until B.4 extraction; drift risk if edited independently before then. _Low, tracked._
- **R4 — Envelope security is contract-only.** Token verification / RLS re-entry / idempotency are B.3; the envelope is validated for shape but not yet trusted. _Expected by phase sequencing._
- **R5 — Branch protection on `main` still not enabled.** Recommend enabling now that CI exists. _Medium._

## Recommendations

1. Approve & merge PR-003; enable **branch protection** on `main` (PR + review + green CI).
2. Proceed to **PR-004 — B.3 Supabase Foundation**: Drizzle config, repository pattern, RLS harness + dual-source tenancy helper + `set_tenant_context` + `processed_messages`, envelope **verification** + idempotency (promoting the workers envelope). No migrations, no business tables.
3. Bump Wrangler to v4 (R2) and, in B.4, extract shared logger/config/envelope into `packages/*` (R3).

## Explicit list of deferred items

- Tenant-token verification, RLS re-entry, idempotency store (`processed_messages`) → **B.3**.
- Producer that publishes to `zenno-events`; real business consumers → later phases.
- KV / Durable Objects / Cloudflare Workflows bindings → introduced when a flow requires them.
- Supabase, Drizzle, database, auth, providers, AI runtime, business modules → their own authorized phases.
- Shared packages (`packages/config`, `packages/shared`, etc.) → **B.4**.
- Real E2E (browser) + Playwright in CI → when `apps/web` has product surface.

## Status

**PR-003 complete. STOPPED for CTO approval.** No business modules, no database, no auth. Liberty Tracker untouched (work in the `zenno-enterprise` clone). Do not start B.3 until approved.
