# ZENNO ENTERPRISE — ARCHITECTURE BASELINE v1.0

> **Status:** OFFICIAL. This is the **single source of architectural truth** for Zenno Enterprise. It consolidates and supersedes, as the canonical entry point, the following approved documents (retained as detailed annexes):
> - `ZENNO_ENTERPRISE_ARCHITECTURE.md` (Constitution v1.0) — approved
> - `ARCHITECTURE_REVIEW_RC1.md` — approved (verdict: APPROVED WITH RECOMMENDATIONS)
> - `ARCHITECTURE_RC1_AMENDMENTS.md` — approved (Readiness 9.4/10)
> - `LESSONS_LEARNED_FROM_LIBERTY_TRACKER.md`, `ADRS_FROM_LIBERTY_TRACKER.md`, `ARCHITECTURE_MAP.md`, `MIGRATION_GUIDE.md` — knowledge base
>
> **Authority:** Every implementation must conform to this Baseline. Any architecture-impacting change requires a new ADR recorded in `ARCHITECTURE_DECISION_LOG.md`. Where this Baseline and an annex differ, **this Baseline wins**.
> **Readiness:** 9.4/10, no Critical/High residual risk.
> **Lineage:** Independent platform. Liberty Tracker contributed **knowledge, not code**.

## Contents
- Part I — Executive Vision & Principles
- Part II — Knowledge Foundation (what we inherited / rejected from Liberty)
- Part III — System Architecture (Constitution + RC1 amendments, folded in)
- Part IV — Data, Tenancy & Security (with A1/A3/A4 mechanisms)
- Part V — AI Runtime & Privacy (with A2 mechanism)
- Part VI — Provider Layer (with A5/A6)
- Part VII — Scalability & Cloud (with A3/A7)
- Part VIII — Architecture Rules & Governance (with A8/A9 + CTO governance rules)
- Part IX — Consolidated ADR Set (Z01–Z22)
- Part X — Reconstruction Roadmap (Phase B micro-phases B.1–B.5)
- Part XI — Readiness Score & Residual Risk Register
- Appendices — Glossary · Naming · Module Registry

---

# Part I — Executive Vision & Principles

**Mission.** Give every business a single, trustworthy operating system for growth that **observes** all marketing/sales/revenue signals, **reasons** over them with AI, and **acts** through governed automation.

**Vision.** An AI-native, multi-tenant platform where a *Brain* builds understanding, an *Executive Engine* turns it into evidence-backed recommendations, and a *Copilot* lets humans question and authorize decisions — edge-first, secure-by-design, observable end-to-end.

**Product principles.** Evidence over opinion · Human-in-command · One source of truth per fact · Safe by default · Progressive disclosure.

**Technical principles.** Clean Architecture · Domain-Driven Design · Event-Driven · Multi-tenant by design · Zero Trust · Observability First · Feature Flags · AI Native · Security by Design · Statelessness.

**AI-first philosophy.** AI is the reasoning substrate, **never on a critical write path**: all reasoning is asynchronous, provider-agnostic, flag-gated, privacy-governed, and produces append-only artifacts that never mutate source-of-truth records.

---

# Part II — Knowledge Foundation (Liberty Tracker → Zenno)

Zenno reuses **patterns**, not code. Canonical distillation (full detail in `LESSONS_LEARNED`/`ADRS_FROM_LIBERTY_TRACKER`):

**Preserved (conceptually):** store-first ingestion · idempotency by natural key · registries of extension · staged pipeline with a single context · "business never calls external `fetch` directly" · PII encrypted at rest + hashed only at send · two separate auth mechanisms (human vs machine) · conscious fail-open for secondary protections · config validated at boot (fail-fast) · append-only for retroactive recompute · correlation id across async boundaries · AI/intelligence always off the critical path.

**Rejected (debts we are born without):** worker in the same process as HTTP · in-memory/per-process metrics · ORM coupled to business logic · auth without refresh/verification/rate-limit · secrets in `.env` · tenant isolation only in app code · "ready but not connected" dead infrastructure · partial test coverage as permanent debt · in-place overwrite with no history.

**Core translation insight:** Liberty is a *stateful single process*; Zenno is *stateless edge compute*. ~40% of Liberty's "infra wins" cannot be copied and are re-solved with Cloudflare/Supabase primitives (Queues, Durable Objects, KV, RLS, Supabase Auth, external metrics sink). See the stack-translation table in `LESSONS_LEARNED §14`.

---

# Part III — System Architecture

### Clean Architecture layers (platform-wide)
`Interface (edge)` → `Application` → `Domain` ← `Infrastructure`. Dependencies point **inward**; domain knows nothing of Hono/Drizzle/Supabase; infrastructure implements domain ports (hexagonal). Enforced at **compile time** (Part VIII / ADR-Z18).

### System diagram
```mermaid
graph TB
    subgraph Edge["Cloudflare Edge"]
        WEB["apps/web — Next.js 15 (RSC)"]
        API["apps/api — Hono Worker (HTTP · webhooks · RPC)"]
        WRK["apps/workers — Queue consumers · Cron · AI runtime"]
        WF["Cloudflare Workflows — durable orchestration"]
        DO["Durable Objects — rate limit · counters · entitlement · conversation · audit-seq"]
        KV["KV — tolerant reads only (flag defs, public config)"]
        Q[["Cloudflare Queues — event bus · jobs · DLQ"]]
    end
    subgraph Cell["Supabase (per cell/region)"]
        PG[("PostgreSQL — RLS · schema per context · read replicas")]
        AUTH["Supabase Auth (JWT · refresh · MFA)"]
        STG["Storage"]; RT["Realtime"]; VLT["Vault/KMS"]
    end
    LOC["Tenant Locator (org→cell,region)"]
    subgraph AI["AI providers"]
        OAI["OpenAI"]; ANT["Anthropic"]; GEM["Google"]
    end
    subgraph EXT["Provider Layer targets"]
        ADS["Google · Meta · TikTok · LinkedIn · Microsoft"]; MSG["WhatsApp · Email"]; PAY["Stripe · Mercado Pago"]
    end
    WEB -->|JWT| API --> LOC
    API --> AUTH & PG & DO & KV
    API -->|outbox→publish| Q --> WRK
    WRK --> WF
    WRK -->|Privacy Gate| OAI & ANT & GEM
    WRK -->|governed actions| ADS & MSG & PAY
    WEB --> RT
```

### Canonical flow (write → reason → act)
Store-first write (RLS by `auth.jwt`) → outbox in same tx → relay to Queue → consumer re-enters RLS via signed Tenant Token (Part IV) → async reasoning through the Privacy Gate (Part V) → append-only artifact → governed provider action only if authorized (Copilot). **No AI or external call on the ingestion response path.**

### Module registry (corrected taxonomy — ADR-Z20)
- **Bounded Contexts (own domain data):** Identity · Workspace · Billing · CRM · Pipeline · Marketing Intelligence · Analytics · Brain · Executive Engine · Copilot · Automation · Experts · Provider Layer.
- **Platform Services (cross-cutting capabilities):** Security · Observability · Feature Flags · Notification Center · **AI Runtime** · Task Engine.
- Ownership boundaries: Brain owns context/memory; Executive owns recommendations; **AI Runtime owns reasoning execution** (a platform capability, not a domain). Task Engine owns the async **substrate contract** (idempotency, DLQ, replay) over Queues/Workflows; Automation owns **business workflows**. (Removed the former "Executive Intelligence surfaces" pseudo-module.)

### Package architecture (pnpm + Turborepo)
```
apps/  web · api · workers
packages/  shared · providers · security · database · ui · types · config · utils · testing
docs/ · scripts/ · .github/
```
Bounded contexts live as Clean-Architecture modules inside `apps/api` & `apps/workers` (`modules/<context>/{domain,application,infrastructure,interface}`) — **explicitly a modular monolith with logical contexts**, isolation enforced at compile time. Layering DAG: `types → utils → shared → config → {database, security, providers} → apps`. `packages/*` may never import `apps/*`. No cycles. `ui` never imports `database`/`providers`/`security`. The shared kernel (`shared`/`types`: `Money`, `Result`, canonical events) is **governed** (strict change control).

### DDD tactical patterns
Aggregates = transactional boundaries; cross-aggregate/context consistency is **eventual** via events. Entities (identity+lifecycle), Value Objects (immutable). Repositories are the only persistence path (ports in domain, Drizzle impls in infrastructure). Domain events raised by aggregates, published **after commit via transactional outbox**. Cross-context reads use **published read models** materialized in the reader's schema with a defined freshness SLA; multi-context flows use **sagas/process managers** with compensation (no distributed transactions).

### Event architecture
Canonical events: versioned, immutable, past-tense, envelope `{ id, name, version, organizationId, workspaceId, correlationId, causationId, occurredAt, actor, payload }`. **Transactional outbox** guarantees "event iff committed" (write + outbox row in one tx; relay publishes after commit). At-least-once delivery → **idempotent consumers** (natural-key dedupe). Outbox is partitioned; per-cell isolation bounds fan-out.

### Observability (Observability First)
Metrics to an **external sink** (Analytics Engine / OTLP) — never in-process. Distributed tracing across HTTP → outbox → queue → consumer → provider by correlation/causation id. Structured JSON logs per request/job. Rule-based alerts (error rate, DLQ depth, queue lag, breaker open, provider failure) via Notification Center. Health: `/health`, `/health/ready` (gates traffic), `/health/live`, `/version` (commit+build). AI usage/cost telemetry is first-class.

---

# Part IV — Data, Tenancy & Security

### Database
Supabase PostgreSQL, **Drizzle** isolated in `packages/database` behind repository ports. **Schema per bounded context.** Access from Workers via the transaction-mode pooler. Universal columns: `id` (ULID/UUIDv7), `organization_id`, `workspace_id`, `created_at/by`, `updated_at/by`, `deleted_at` (soft delete), `version` (optimistic concurrency + change versioning). Append-only `*_history` companions; append-only, hash-chained `audit.audit_log`. Migrations additive/backward-compatible (new columns nullable) → safe code rollback. Indexes lead with `(workspace_id, …)`; partial indexes exclude soft-deleted rows; natural-key uniqueness for idempotency. **Phase 1 configures Drizzle but creates no migrations.**

### Multi-tenant model
`Organization → Workspace → Member` (users are N:N with workspaces via `Member` + role). RBAC roles: OWNER (org), ADMIN/MEMBER/ANALYST (workspace), SERVICE (machine). **Two independent gates, both required:** RBAC (application) **and** RLS (database). Every side-effect additionally checks Billing **entitlements** and **feature flags**.

### Tenant isolation — RLS with dual-source tenancy (ADR-Z04 + ADR-Z11)
RLS policies never read `auth.jwt()` directly; they call a `SECURITY DEFINER` helper returning the active workspace from **either** the verified edge JWT **or** a session GUC set only by a validated **Tenant Token**.

**Background-worker isolation (Blocker-1 resolution, A1):**
- Queue envelope carries a signed, short-lived **Tenant Token** (claims = org/workspace/principal + exp + nonce + messageId), minted with a Vault key. Event payload is **never** trusted for tenancy.
- Consumers use a dedicated **`worker` DB role with RLS enabled** — **`service_role` is forbidden** on tenant paths (reserved for migrations, platform-admin, tenant-locator).
- `zenno.set_tenant_context(token)` (SECURITY DEFINER) verifies signature+exp+nonce, confirms the workspace is active, and sets `app.organization_id/workspace_id/principal_id` GUCs (`is_local`), all inside the query transaction. RLS reads the GUCs → **RLS re-entered on async paths.**
- **Replay protection:** timestamp window + token exp + nonce. **Idempotency:** `task.processed_messages(consumer, message_id)` insert-first. **DLQ:** native + append-only `task.dead_letters` + `AlertRaised`; replay re-mints a fresh token (re-validates workspace). (Sequence diagrams: annex `ARCHITECTURE_RC1_AMENDMENTS §A1`.)

### Security architecture
- **Auth (human):** Supabase Auth — short-lived access + refresh, email verification, login rate limiting, optional MFA/TOTP.
- **Auth (machine):** API keys `zk_live_<random>` — stored hashed (O(1) lookup) with an encrypted copy governed by ADR-Z11-note (prefer show-once + rotate; reversible copy only if product truly requires re-display). Distinct edge middleware.
- **Zero Trust:** every request (incl. worker→DB) authenticated + tenant-scoped; least-privilege credentials; queue messages carry signed tenant context re-verified by consumers.
- **Encryption / key rotation (A4, ADR-Z14):** TLS in transit; Supabase-managed at rest; sensitive PII additionally protected by **envelope encryption** — per-record **DEK** wrapped by a **KEK** in Vault/KMS, `key_version` column; rotation re-wraps DEKs (no data re-encryption); **crypto-shredding** (delete subject DEK) powers right-to-erasure. Hash PII only at send time.
- **Secrets:** Supabase Vault + Cloudflare Worker secrets; typed access via `packages/config`; `.env.example` documents names only, sectioned (Frontend · Backend · Workers · Google · OpenAI · Anthropic · Stripe · Mercado Pago · WhatsApp).
- **Rate limiting:** per-IP + per-tenant via Durable Objects (strongly consistent); auth endpoints rate-limited; fail-closed for authentication.
- **Audit log:** append-only, hash-chained (per-tenant sequence via DO), tenant-scoped by RLS, covering all privileged/side-effectful actions.
- **Security headers:** HSTS, content-type/frame/referrer, CSP for `apps/web`. Public ingestion CORS permissive **by design** (arbitrary customer origins; real authz in-handler); admin/dashboard CORS restricted.

### RLS test strategy (A9, ADR-Z19)
Mandatory CI suite: for every tenant table assert cross-tenant deny on **both** the edge-JWT path and the **worker GUC path**, reject unsigned/expired tokens, forbid `service_role` on tenant paths, exclude soft-deleted rows. `SECURITY DEFINER` helpers + indexed tenancy mandated from the first migration. Harness seeded in `packages/testing` during Phase 1.

---

# Part V — AI Runtime & Privacy

**AI Runtime** (platform capability; only place that calls LLMs). LLM abstraction (`LanguageModel` port) over OpenAI/Anthropic/Google; **model router** (capability/cost/latency/residency/availability + failover with quality-tier awareness); **versioned, typed prompt registry**; **context engine** (Brain retrieval + tenancy filter + token budget); **memory** owned by Brain (append-only, with lifecycle: summarize/tier/expire). Reasoning is bounded (token/cost/time), fully traced (prompt+model+inputs hash+outputs), and produces append-only artifacts; **no reasoning run performs a side-effect** — it only proposes actions that flow through Copilot authorization and Automation.

### Privacy-by-construction (Blocker-2 resolution, A2, ADR-Z12)
Pipeline: **classify → consent → minimize/redact → residency-route → reason → audit → retain/erase.**
- **Classification P0–P4** via a machine-readable **data catalog** (every column tagged; convention seeded in Phase 1 so schemas are born tagged). P0 direct-id → pseudonymize; P1 quasi-id → redact/coarsen; **P2 sensitive → never sent**; P3 derived/P4 non-personal → allowed.
- **Privacy Gate** (mandatory stage before the router): structured redaction by catalog + free-text NER **fail-closed** + secret stripping + injection guards; pseudonym mapping stays inside the tenant boundary and is never sent; de-tokenize only after provider return.
- **Consent:** per-data-subject AI scope (CRM); no consent → excluded from AI context. **Residency routing:** only provider+region satisfying tenant policy + zero-retention/no-training capability; else degrade to redacted-only or refuse (never silent).
- **Retention:** raw context ephemeral (never persisted); artifacts store redacted context + output + **redaction manifest**; TTL per class. **Right to erasure:** crypto-shred subject DEK + tombstone artifacts + purge/rebuild Brain memory + provider zero-retention.
- **Cost governance:** per-tenant **token budgets tied to Billing entitlements** (immediate consistency via Entitlement DO). (Full data-flow diagram: annex `§A2`.)

---

# Part VI — Provider Layer

Single anti-corruption boundary to the outside world; **only** the Provider Layer and AI Runtime call external SDKs/HTTP. 

### Capability-typed provider families (A6, ADR-Z16)
Not one mega-port. Families, each its own port, sharing only lifecycle mixins (`Connectable`/`Verifiable`/`Healthcheckable`): `ConversionSink` · `AdInsightsSource` · `TagManager` · `PaymentProcessor` · `MessagingChannel` · `EmailSender` · `ObjectStore`. A provider implements only the families it supports; "new provider without touching existing code" holds **within a family**. Storage ownership resolved: **R2** for large/exported blobs, **Supabase Storage** for app-managed user assets.

### Provider rules
Credentials as Vault refs (envelope-encrypted); idempotent store-first delivery with unique receipts; per-provider circuit breaker + retry; exhausted deliveries → Task Engine DLQ + replay; inbound webhooks **signature-verified + replay-protected** (timestamp window + nonce/delivery-id idempotency) then translated to canonical events (external shapes never leak inward).

### OAuth & credential lifecycle (A5, ADR-Z15)
The `Connection` aggregate owns encrypted refresh token (envelope), short-TTL access-token cache in a DO, automatic refresh, revocation handling (→ degraded + re-consent), rotation, and per-connection health/last-verified.

### Marketing & external targets
Google (Ads/GA4/GTM/Search Console/Merchant/Business Profile) · Meta · TikTok · LinkedIn · Microsoft (Conversion APIs + offline conversions) · WhatsApp · Stripe · Mercado Pago · Email. Marketing Intelligence owns marketing facts + attribution (registry-driven models, append-only touchpoints, offline-conversion bridge from won deals).

---

# Part VII — Scalability & Cloud

### Cell architecture (Blocker-3 resolution, A3, ADR-Z13)
Platform partitioned into **cells** (self-contained Supabase project + Workers + Queues + DOs per region). Scale = add cells. A global **Tenant Locator** (`organizationId → {cellId, region}`) is the only near-global component — tiny, versioned, edge-cached, immediate invalidation. **Exists from day one** (trivial single-cell mapping) so adding cells needs no app rewrite. Tenant export/import tooling enables rebalancing (later phase). **Read replicas** per cell serve analytics/read-model/Copilot reads.

### Consistency-tiered storage (ADR-Z21)
| Read | Store | Consistency |
|---|---|---|
| Auth/tenancy, money, irreversible gates, hard kill-switch, entitlement-gated side-effects | Postgres / **DO** | **Immediate** |
| Feature-flag definitions, public config, static lookups | **KV** | Eventual (tolerant only) |
| Analytics/read models, Copilot history | Read replica | Bounded lag (SLA) |
- **KV is forbidden** for authoritative entitlement/kill-switch decisions. Cache invalidation is event-driven (`FlagChanged`/`EntitlementChanged`/placement change bump a version key + purge). 
- **Feature flags:** source of truth in Postgres; non-critical replicated to KV (versioned); `strict` flags (hard kill-switch/security/billing) read from DO/PG (immediate). 
- **Entitlements:** Billing source of truth + per-workspace **Entitlement DO** with immediate invalidation. 
- **Kill-switch:** soft (KV, seconds) vs **hard** (DO/PG, immediate) + global platform hard-kill DO at the edge.

### Cloudflare correctness rules
Stateless `apps/api` & reasoning; state only in Postgres/DO/KV/Queues. Provider fan-out = **one queue message per delivery** (respects subrequest limits). Long/multi-step/resumable work uses **Cloudflare Workflows** (durable execution, A7/ADR-Z17) — not a bespoke engine; Queues remain fan-out; DOs remain per-key coordination. Context assembly respects the 128 MB isolate budget. Near-zero cold starts (isolates).

---

# Part VIII — Architecture Rules & Governance

### Enforced architecture rules (fitness functions — ADR-Z18)
Forbidden imports **fail to compile** (TS project references) and are re-checked by a **non-skippable CI gate** (dependency-cruiser + architecture test in `packages/testing`):
- `packages/*` never import `apps/*`; domain never imports Hono/Drizzle/Supabase/provider SDKs/`fetch`; a context never imports another context's `domain`/`infrastructure` (cross-context only via `shared` contracts); `ui` never imports `database`/`providers`/`security`; no cycles; layering DAG respected. External SDK/HTTP calls only in `providers` + AI Runtime.

### Governance rules (CTO-mandated — binding from v1.0)
1. **No feature enters without an ADR** when it impacts architecture.
2. **No module breaks the boundaries** defined in this Baseline.
3. **No code is accepted without passing the architectural fitness tests** (import rules, layer isolation, RLS tests, boundary/cycle checks).
4. **Every relevant change updates `ARCHITECTURE_DECISION_LOG.md`.**

These are CI-enforced where mechanizable (rules 2–3) and process-enforced in review (rules 1, 4). Violations block merge.

### Change control
The shared kernel (`packages/shared`, `packages/types`) is governed: changes require an ADR. Canonical event payloads and RLS policies are versioned; changing a payload = a new version, never in-place. Each canonical event and each RLS policy has a named owning context.

---

# Part IX — Consolidated ADR Set

Full text of Z01–Z10 in the Constitution (`ZENNO_ENTERPRISE_ARCHITECTURE.md §20`); Z11–Z22 in `ARCHITECTURE_RC1_AMENDMENTS.md`. Canonical index (authoritative status in `ARCHITECTURE_DECISION_LOG.md`):

| ADR | Decision | Source | Status |
|---|---|---|---|
| Z01 | Cloudflare Workers + Hono (stateless edge) compute | Constitution | Accepted |
| Z02 | Supabase (PG+Auth+RLS+Storage+Realtime+Vault) backbone | Constitution | Accepted |
| Z03 | Drizzle isolated behind repository ports | Constitution | Accepted |
| Z04 | RLS primary tenant isolation; RBAC secondary | Constitution | Accepted |
| Z05 | Cloudflare Queues + separate consumer Worker | Constitution | Accepted |
| Z06 | AI async, provider-agnostic, off critical path | Constitution | Accepted |
| Z07 | Event-driven contexts + transactional outbox | Constitution | Accepted |
| Z08 | pnpm + Turborepo monorepo, enforced boundaries | Constitution | Accepted |
| Z09 | Soft delete + append-only history + hash-chained audit | Constitution | Accepted |
| Z10 | YAGNI-disciplined extensibility | Constitution | Accepted |
| Z11 | Signed Tenant Token + GUC-based RLS re-entry for workers | RC1-A1 | Accepted |
| Z12 | AI Privacy Gate (privacy-by-construction) | RC1-A2 | Accepted |
| Z13 | Cell architecture + Tenant Locator | RC1-A3 | Accepted |
| Z14 | Envelope encryption + key rotation + crypto-shred erasure | RC1-A4 | Accepted |
| Z15 | Provider OAuth/credential lifecycle | RC1-A5 | Accepted |
| Z16 | Capability-typed provider interfaces | RC1-A6 | Accepted |
| Z17 | Cloudflare Workflows for durable orchestration | RC1-A7 | Accepted |
| Z18 | Compile-time architecture enforcement + CI fitness gate | RC1-A8 | Accepted |
| Z19 | RLS test strategy (incl. worker GUC path) | RC1-A9 | Accepted |
| Z20 | Module taxonomy: 13 contexts + 6 platform services | RC1-A10 | Accepted |
| Z21 | Strict consistency-tier storage (KV tolerant-only; entitlement/kill-switch immediate) | RC1-A3 | Accepted |
| Z22 | Phased Phase-B bootstrap (B.1–B.5) + architectural governance rules | Baseline v1.0 | Accepted |

---

# Part X — Reconstruction Roadmap (Phase B)

Phase B executes as **five gated micro-phases**, each ending in a mandatory STOP for CTO review. **Infrastructure only** — no business context is built until its own later phase is authorized. The Phase-1-bound amendment mechanisms (Z11 tenancy helper, Z13 locator + Z21 consistency tiers, Z14 key conventions, Z18 enforcement, Z19 RLS harness, Z20 taxonomy, Z12 classification convention) fold into the relevant micro-phase.

| Micro-phase | Scope | Amendment mechanisms landed | Gate |
|---|---|---|---|
| **B.1 Repository Bootstrap** | pnpm workspace + Turbo · TypeScript (strict, project refs) · ESLint · Prettier · EditorConfig · Husky · lint-staged · GitHub Actions (lint·typecheck·test·build) · Vitest · Playwright · quality gate | Z18 compile-time boundaries + non-skippable CI fitness gate; Z20 taxonomy in module layout | **STOP** |
| **B.2 Cloud Infrastructure** | `apps/api` Hono on Workers (health/version, logger + correlation id, no business routes) · `packages/config` (Zod env, sectioned) · secrets wiring (Vault/Worker secrets) · Queue binding declared (no business consumer) | Z01, Z05 skeleton; Z21 consistency-tier policy documented; env sections incl. AI/providers | **STOP** |
| **B.3 Supabase Foundation** | Supabase wiring · `packages/database` (Drizzle config, **no migrations**) · repository pattern · **RLS harness** + dual-source tenancy helper + `set_tenant_context` + `worker` role + `processed_messages` (mechanism only) | Z02, Z03, Z04, **Z11**, Z19; Z14 key-column conventions; Z12 classification catalog convention | **STOP** |
| **B.4 Shared Packages** | `packages/{types,config,security,providers,utils,shared,testing}` scaffolding · security ports (auth verify, RBAC evaluator, crypto/envelope ports) · provider **capability family** interfaces (no concrete providers) · Tenant Locator indirection | Z16 family interfaces; Z13 locator; Z14 crypto ports; Z08 layering | **STOP** |
| **B.5 Frontend Foundation** | `apps/web` Next.js 15 + Tailwind + shadcn/ui · `packages/ui` design system · design tokens · theme (light/dark) · TanStack Query + RHF + Zod wiring (no product screens) | Z08; shared Zod schemas from `packages/shared` | **STOP** |

**After B.5:** business modules begin, each in its own authorized phase, each attaching its later-phase amendments (Z12 full Privacy Gate, Z15 OAuth, Z17 Workflows-based Automation, per-context read models/sagas).

**Phase-B entry preconditions (unchanged):** reconnect to `zenno-enterprise`; verify `git remote -v`/`pwd`/`ls`; confirm remote is `zenno-enterprise`; read `PROJECT_MANIFEST.md`/`README.md`/`docs/`; carry this Baseline + annexes; only then start B.1.

---

# Part XI — Readiness Score & Residual Risk Register

**Architecture Readiness: 9.4 / 10** (Architecture 9.5 · Security 9.5 · Scalability 9.5 · Maintainability 9.5 · Observability 9.5 · AI 9.5 · Cloud 9.5 · Performance 9.0 · DevEx 9.0). All RC1 blockers closed on paper; all P1s resolved.

**Residual risks — none Critical/High:**
| ID | Risk | Class | Mitigation |
|---|---|---|---|
| R-A | Cloudflare + Supabase vendor lock-in | Medium (accepted) | Capability + repository ports localize coupling; cells are replaceable units |
| R-B | RLS + transaction-pooler operational complexity | Medium | Z19 test suite + `SECURITY DEFINER` helpers |
| R-C | AI provider dependence / model drift | Medium | Abstraction + quality-tier router + prompt pinning + eval harness (AI phase) |
| R-D | Cell-migration tooling deferred | Low | Locator makes it possible; non-blocking at launch scale |
| R-E | Free-text PII redaction imperfect | Low→Med | Fail-closed + pseudonymize + P2-never-sent + manifests + red-team (AI phase) |
| R-F | Outbox relay / realtime fan-out at scale | Low | Partitioned outbox + per-cell isolation + subscription budget/polling fallback |
| R-G | AI cost governance at scale | Low | Per-tenant token budgets via Entitlement DO |
| R-H | Operational maturity (multi-cell DR/backups) | Medium | Runbooks + per-cell backup/restore + DR drills (ops phase) |

The residual 0.6 is **inherent and accepted**, not open debt.

---

# Appendices

**A · Glossary.** Organization/Workspace/Member (tenancy) · TenantContext (`{organizationId, workspaceId, role, principal}`) · Tenant Token (signed per-message tenancy credential) · Canonical Event (versioned integration fact) · Decision Trace/Evidence (recommendation lineage) · AuthorizationGrant (audited human approval) · Privacy Gate (PII redaction stage) · Cell (self-contained regional stack) · Tenant Locator (`org→cell,region`) · DEK/KEK (data/key encryption keys).

**B · Naming.** Packages `@zenno/<name>`; DB `snake_case`, one schema per context, ULID/UUIDv7 ids; events `PascalCase` past-tense + version (`ConversionRecorded.v1`); env `SCREAMING_SNAKE_CASE` sectioned; modules `apps/<app>/src/modules/<context>/{domain,application,infrastructure,interface}`.

**C · Module Registry.** 13 bounded contexts + 6 platform services (Part III), each with a named owner, schema, published events, and read models — the authoritative list for ownership disputes.

---

### Baseline status
This is **Zenno Enterprise Architecture Baseline v1.0** — the single source of architectural truth, readiness **9.4/10**, no Critical/High residual risk. It contains **no application code, no scaffold, and no repository modifications. Liberty Tracker remains 100% untouched.**

**Change process from here:** any architecture-impacting decision is recorded in `ARCHITECTURE_DECISION_LOG.md` with a new ADR id; this Baseline is amended by reference, never silently. **STOP — awaiting CTO authorization to begin Phase B (starting at micro-phase B.1) upon reconnection to `zenno-enterprise`.**
