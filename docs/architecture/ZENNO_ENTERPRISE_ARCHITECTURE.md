# ZENNO ENTERPRISE — ARCHITECTURE (Official Constitution)

> **Status:** Definitive architectural specification. This document describes the platform *as if it already existed*. It contains **no application code, no pseudocode, and no TODOs** — only binding architectural decisions.
>
> **Authority:** This is the constitution of Zenno Enterprise. Every future implementation must conform to it. Deviations require a new ADR (§20) approved by the CTO.
>
> **Lineage:** Zenno Enterprise is an independent platform. It reuses **knowledge** from Liberty Tracker (see the Phase A artifacts: `LESSONS_LEARNED`, `ARCHITECTURE_MAP`, `ADRS`, `MIGRATION_GUIDE`) but **no code**. Every Liberty pattern referenced here has been translated to Zenno's stateless, edge-native, Supabase-backed model.

## Table of Contents
1. Executive Vision
2. Architecture Overview
3. Module Boundaries
4. Package Architecture
5. Domain Driven Design
6. Database Architecture
7. Multi-Tenant Model
8. Security Architecture
9. AI Runtime
10. Provider Layer
11. Marketing Platform
12. Executive Intelligence
13. Copilot
14. Automation
15. Event Architecture
16. Deployment
17. Scalability
18. Observability
19. Architecture Rules
20. Architecture Decision Records
— Appendix A: Canonical glossary · Appendix B: Naming conventions

---

## 1. Executive Vision

### Mission
Give every business a single, trustworthy operating system for growth — one that **observes** all of its marketing, sales, and revenue signals, **reasons** over them with AI, and **acts** through governed automation, so that operators make decisions with evidence instead of guesswork.

### Vision
Zenno is the **autonomous growth platform**: an AI-native, multi-tenant enterprise system where a *Brain* continuously builds understanding, an *Executive Engine* turns understanding into recommendations with a full decision trace, and a *Copilot* lets humans converse with, question, and authorize those decisions. The platform is **edge-first, secure-by-design, and observable end-to-end**.

### Product principles
1. **Evidence over opinion.** Every recommendation carries a traceable chain of evidence (Decision Trace, §12).
2. **Human-in-command.** AI proposes; humans authorize anything side-effectful. Trust is earned through transparency, not hidden autonomy (§13 Trust model).
3. **One source of truth per fact.** A datum is owned by exactly one bounded context; others read it through contracts, never by reaching into another context's tables.
4. **Safe by default.** The most private, least-privileged, most reversible option is the default everywhere (consent, sharing, deletion, automation).
5. **Progressive disclosure.** Simple surfaces for operators; full depth for power users and auditors.

### Technical principles
1. **Clean Architecture.** Dependencies point inward: `domain` ← `application` ← `infrastructure`/`interface`. The domain knows nothing about Hono, Drizzle, or Supabase.
2. **Domain-Driven Design.** The system is partitioned into bounded contexts with explicit aggregates, value objects, domain events, and anti-corruption layers at every boundary.
3. **Event-Driven.** Contexts integrate primarily through canonical domain events on an event bus, not synchronous cross-context calls.
4. **Multi-tenant by design.** Tenancy (`Organization → Workspace`) is a first-class concept enforced at the database via **Row Level Security**, not only in application code.
5. **Zero Trust.** Every request is authenticated, authorized, and tenant-scoped at every layer; no implicit trust from network position or prior hop.
6. **Observability First.** Structured logs, metrics, traces, correlation IDs, and health are part of the scaffold, never a later "hardening" phase.
7. **Feature Flags.** Every non-trivial capability ships behind a flag; dormant code is safe code.
8. **AI Native.** LLM reasoning is a core runtime, provider-agnostic, always asynchronous relative to critical write paths.
9. **Security by Design.** Encryption, secrets management, audit, and least privilege are architectural constraints, not features.
10. **Statelessness.** Application compute (Cloudflare Workers) holds no cross-request state; all state lives in Supabase, Durable Objects, KV, or Queues.

### AI-first philosophy
Zenno is not "a product with an AI feature." AI is the **reasoning substrate**: the Brain ingests canonical events and builds context/memory; the Executive Engine reasons over that context to produce recommendations; the Copilot is the conversational surface over the same reasoning. Crucially, **AI never sits on a critical write path** — ingestion and transactional writes complete without waiting on any LLM. All AI runs as asynchronous consumers with timeouts, retries, and circuit breakers, behind feature flags, producing **append-only** artifacts (predictions, summaries, recommendations) that never mutate source-of-truth records.

---

## 2. Architecture Overview

### System layers (Clean Architecture, applied platform-wide)

| Layer | Responsibility | Depends on | Never depends on |
|---|---|---|---|
| **Interface** (edge) | HTTP (Hono routes), RPC, webhooks, Next.js server actions | application | infrastructure internals |
| **Application** | use cases, orchestration, transaction boundaries, authorization checks | domain | HTTP/DB drivers |
| **Domain** | entities, aggregates, value objects, domain events, invariants | (nothing) | everything technical |
| **Infrastructure** | Drizzle repositories, Supabase, Queues, KV, Durable Objects, provider SDK adapters | domain interfaces | interface layer |

Dependency direction is strictly inward. Infrastructure implements interfaces (ports) declared in the domain/application layers (hexagonal/ports-&-adapters).

### Complete system diagram

```mermaid
graph TB
    subgraph Edge["Cloudflare Edge"]
        WEB["apps/web — Next.js 15 (RSC + Server Actions)"]
        API["apps/api — Hono Worker (HTTP · webhooks · RPC)"]
        WRK["apps/workers — Queue consumers · Cron · AI runtime"]
        DO["Durable Objects — rate limit · counters · conversation state"]
        KV["KV — flags · config cache · hot reads"]
        Q[["Cloudflare Queues — domain events · jobs · DLQ"]]
    end

    subgraph Supabase["Supabase (managed)"]
        PG[("PostgreSQL — RLS, schemas per context")]
        AUTH["Supabase Auth (JWT · refresh · MFA)"]
        STG["Storage (objects, signed URLs)"]
        RT["Realtime (change streams)"]
        VLT["Vault (secrets, KMS)"]
    end

    subgraph AIProviders["AI providers"]
        OAI["OpenAI"]; ANT["Anthropic"]; GOOG["Google (Gemini)"]
    end

    subgraph ExternalProviders["Provider Layer targets"]
        GADS["Google Ads · GA4 · GTM · GSC · Merchant · GBP"]
        META["Meta"]; TT["TikTok"]; LI["LinkedIn"]; MS["Microsoft"]
        WA["WhatsApp"]; STR["Stripe"]; MP["Mercado Pago"]; MAIL["Email"]
    end

    WEB -->|Bearer JWT| API
    WEB -->|reads change streams| RT
    API --> AUTH
    API --> PG
    API -->|publish events / enqueue| Q
    API --> DO
    API --> KV
    Q --> WRK
    WRK --> PG
    WRK --> VLT
    WRK -->|reasoning| OAI & ANT & GOOG
    WRK -->|governed side-effects| GADS & META & TT & LI & MS & WA & STR & MP & MAIL
    API --> STG
```

### Data flow (canonical write → reason → act)

```mermaid
sequenceDiagram
    autonumber
    participant Client
    participant API as apps/api (Hono)
    participant PG as Supabase PG (RLS)
    participant Q as Cloudflare Queue (event bus)
    participant WRK as apps/workers
    participant AI as AI Runtime
    participant Prov as Provider Layer

    Client->>API: authenticated request (tenant-scoped)
    API->>PG: transactional write (source of truth)
    API->>Q: publish CanonicalEvent (after commit)
    API-->>Client: fast response (no AI on this path)
    Q->>WRK: deliver event (retry + DLQ native)
    WRK->>AI: reason (flag-gated, async, timeout+breaker)
    AI-->>WRK: recommendation / prediction (append-only)
    WRK->>PG: insert append-only artifact
    WRK->>Prov: governed action (only if authorized)
    Prov-->>WRK: result → EventForward-style receipt
```

### External services
- **Supabase**: Postgres (system of record), Auth, Storage, Realtime, Vault.
- **Cloudflare**: Workers (compute), Queues (async), Durable Objects (consistent state), KV (edge cache), Analytics Engine (metrics sink), R2 (optional large-object storage).
- **AI**: OpenAI, Anthropic, Google — behind one abstraction (§9).
- **Provider Layer** targets: Google suite, Meta, TikTok, LinkedIn, Microsoft, WhatsApp, Stripe, Mercado Pago, Email (§10).

### Internal modules
Twenty bounded contexts (§3), grouped as: **Platform** (Identity, Security, Workspace, Billing, Notification Center, Observability, Feature Flags), **Ingestion & Providers** (Provider Layer, Marketing Intelligence, Analytics), **Intelligence** (Brain, Executive Engine, AI Runtime, Experts), **Action** (Automation, Task Engine, Copilot, CRM, Pipeline).

---

## 3. Module Boundaries

Each module is a **bounded context** with a single owner, its own database schema, its own aggregates, and a published contract (events + read models). Cross-context communication is **event-driven by default**; synchronous reads cross boundaries only through explicit anti-corruption read models. No context reads another context's tables directly.

| # | Module | Owns (source of truth) | Publishes | Consumes | Boundary rule |
|---|---|---|---|---|---|
| 1 | **Identity** | organizations, workspaces, users, members, roles | `MemberInvited`, `RoleChanged`, `WorkspaceCreated` | Auth events | Only Identity writes membership/roles |
| 2 | **Security** | API keys, secrets refs, audit log, RLS policies contract | `AuditRecorded`, `ApiKeyRotated` | all contexts (audit) | Audit is append-only; no deletes |
| 3 | **Workspace** | workspace settings, preferences, feature entitlements | `SettingsChanged` | Billing (entitlements) | Settings are per-workspace, RLS-scoped |
| 4 | **Billing** | plans, subscriptions, invoices, usage, entitlements | `SubscriptionChanged`, `UsageMetered` | Provider Layer (Stripe/MP) | Only Billing talks money; entitlements gate features |
| 5 | **Provider Layer** | connections, credentials refs, sync cursors, delivery receipts | `ProviderConnected`, `DeliveryCompleted` | Marketing, Automation, Notification | Only place that calls external SDKs |
| 6 | **Marketing Intelligence** | campaigns, ad metrics, conversions, attribution | `ConversionRecorded`, `AttributionCalculated` | Provider Layer, Analytics | Owns marketing facts; attribution append-only |
| 7 | **Analytics** | canonical metrics, aggregates, read models | `MetricMaterialized` | all fact-producing contexts | Read-optimized; never a write authority |
| 8 | **Brain** | knowledge graph, context, memory, embeddings | `ContextUpdated`, `MemoryWritten` | canonical events (all) | Owns AI context/memory; append-only memory |
| 9 | **Executive Engine** | KPIs, forecasts, recommendations, decision traces, health scores | `RecommendationIssued`, `HealthScored` | Brain, Analytics | Recommendations are proposals, never actions |
| 10 | **Copilot** | conversations, messages, suggested actions, authorizations | `ActionAuthorized`, `ConversationClosed` | Executive Engine, Brain | Human authorization gateway |
| 11 | **Automation** | workflows, triggers, schedules, runs | `WorkflowTriggered`, `RunCompleted` | events (all), Task Engine | Executes only governed, authorized actions |
| 12 | **Task Engine** | jobs, queue state, retries, DLQ, replay | `JobEnqueued`, `JobExhausted` | Automation, all async producers | The only async execution substrate |
| 13 | **Experts** | expert definitions, playbooks, skill registry | `ExpertInvoked` | Brain, Copilot | Domain-specialist reasoning modules |
| 14 | **CRM** | contacts, companies, identities, consent | `ContactCreated`, `ConsentChanged` | Marketing, Provider Layer | Owns people/consent; PII governance here |
| 15 | **Pipeline** | deals, stages, activities, forecasting inputs | `DealMoved`, `DealWon` | CRM, Executive Engine | Owns sales pipeline state |
| 16 | **Notification Center** | notifications, channels, delivery prefs, digests | `NotificationDispatched` | all contexts | Fan-out only; owns delivery preferences |
| 17 | **Observability** | metrics, traces, logs contract, alerts, health | `AlertRaised` | all contexts (telemetry) | Cross-cutting; read-only over others |
| 18 | **Feature Flags** | flag definitions, targeting, rollout state | `FlagChanged` | all contexts | Single flag authority; KV-cached |
| 19 | **Executive Intelligence surfaces** | (composition of §12 read models) | — | Executive Engine | Presentation/read composition only |
| 20 | **AI Runtime** | prompt registry, model routing, reasoning runs, token/usage | `ReasoningCompleted` | Brain, Executive, Copilot, Experts | Only place that calls LLM providers |

**Global boundary invariants**
- A context may **publish** events and **subscribe** to events. It may **not** import another context's domain or infrastructure.
- Shared vocabulary (canonical event shapes, common value objects) lives in `packages/shared` + `packages/types`, never in a specific context.
- External SDK calls are allowed **only** in Provider Layer and AI Runtime. All other contexts request actions via events/commands.

---

## 4. Package Architecture

**Monorepo:** pnpm workspaces + Turborepo. TypeScript project references. Strict mode everywhere.

```
zenno-enterprise/
├── apps/
│   ├── web/                     # Next.js 15 · React 19 · Tailwind · shadcn/ui · TanStack Query · RHF · Zod · Framer Motion
│   ├── api/                     # Hono on Cloudflare Workers — Interface + Application wiring for synchronous surfaces
│   └── workers/                 # Cloudflare Workers — Queue consumers, Cron triggers, AI Runtime execution (async)
├── packages/
│   ├── shared/                  # Canonical event contracts, cross-context Zod schemas, Result/Either, error taxonomy
│   ├── providers/               # Provider Layer adapters (Google/Meta/TikTok/.../Stripe/MP/WhatsApp/Email) behind one port
│   ├── security/                # Auth verification, RLS policy contracts, RBAC evaluator, crypto ports, secrets access, headers
│   ├── database/                # Drizzle schema, migrations config (no migrations in Phase 1), repository interfaces + impls, Supabase client
│   ├── ui/                      # shadcn/ui-based design system, primitives, theming (light/dark), motion presets
│   ├── types/                   # Pure TypeScript types/enums shared across layers (no runtime code)
│   ├── config/                  # Zod-validated environment loading, sectioned config, feature-flag client
│   ├── utils/                   # Pure, side-effect-free helpers (ids, dates, slugify, money, hashing wrappers)
│   └── testing/                 # Vitest setup, Playwright fixtures, factories, test doubles, contract-test harness
├── docs/                        # Architecture, ADRs, module handbooks (this constitution lives here in Phase B)
├── scripts/                     # Repo automation (codegen, checks) — no business logic
└── .github/                     # GitHub Actions: lint · typecheck · test · build (+ preview/deploy in later phases)
```

**Bounded contexts live inside `apps/api` and `apps/workers`** as Clean-Architecture modules (`modules/<context>/{domain,application,infrastructure,interface}`). Rationale: contexts share the same deployment substrate and the same DB; extracting each to its own package adds friction without isolation benefit at this scale. Cross-context contracts are the only thing hoisted to `packages/shared`.

**Package dependency rules** (enforced by lint, see §19):
- `types` depends on nothing.
- `utils` depends only on `types`.
- `shared` depends on `types`, `utils`.
- `config` depends on `types`, `utils`, `shared`.
- `database`, `security`, `providers` depend on `shared`, `types`, `utils`, `config` — never on each other except through `shared` contracts.
- `ui` depends on `types`, `shared` (for view-model types) — never on `database`/`providers`/`security`.
- `apps/*` may depend on any `packages/*`. `packages/*` may **never** depend on `apps/*`.
- No circular dependencies anywhere (enforced).

---

## 5. Domain Driven Design

### Strategic design
- **Bounded contexts** = the 20 modules of §3. Each has a ubiquitous language documented in its handbook.
- **Context map relationships:**
  - *Customer/Supplier:* Marketing/CRM (customer) ↔ Provider Layer (supplier).
  - *Conformist:* every context conforms to Identity's tenancy model (`organizationId`, `workspaceId`).
  - *Anti-Corruption Layer:* Provider Layer and AI Runtime wrap all external models; internal contexts never see a vendor's shape.
  - *Published Language:* canonical events in `packages/shared` are the lingua franca.

### Tactical design (patterns used platform-wide)
- **Aggregates** enforce invariants transactionally; one aggregate = one transactional boundary. Cross-aggregate consistency is **eventual**, via events.
- **Entities** have identity + lifecycle; **Value Objects** are immutable and compared by value.
- **Repositories** are the only way aggregates are loaded/persisted; they expose collection-like interfaces (ports) in the domain, implemented in infrastructure (Drizzle).
- **Domain Services** hold logic that doesn't belong to a single aggregate.
- **Domain Events** are raised by aggregates and published after commit (transactional outbox pattern, §15).

### Representative aggregates & value objects

| Context | Aggregate root | Key entities | Value objects |
|---|---|---|---|
| Identity | `Organization` | `Workspace`, `Member` | `Role`, `Email`, `Slug` |
| Billing | `Subscription` | `Invoice`, `UsageRecord` | `Money`, `Plan`, `BillingPeriod` |
| CRM | `Contact` | `Company`, `ConsentRecord` | `EmailHash`, `PhoneHash`, `ConsentScope` |
| Pipeline | `Deal` | `Activity`, `StageTransition` | `Stage`, `Probability`, `Money` |
| Marketing | `Campaign` | `Conversion`, `Touchpoint` | `AttributionModel`, `ClickId`, `Channel` |
| Provider Layer | `Connection` | `DeliveryReceipt`, `SyncCursor` | `CredentialRef`, `ProviderId` |
| Executive Engine | `Recommendation` | `DecisionTrace`, `Evidence` | `Confidence`, `KpiSnapshot`, `HealthScore` |
| Copilot | `Conversation` | `Message`, `SuggestedAction` | `AuthorizationGrant`, `TrustLevel` |
| Automation | `Workflow` | `Trigger`, `Run`, `Step` | `Schedule`, `Condition`, `RetryPolicy` |
| Brain | `KnowledgeContext` | `MemoryEntry`, `Embedding` | `ContextKey`, `Vector`, `Relevance` |

### Domain event conventions
- Named in past tense (`ConversionRecorded`), versioned (`v1`), immutable.
- Carry `organizationId`, `workspaceId`, `correlationId`, `causationId`, `occurredAt`, and a typed payload.
- Are the contract between contexts; changing a payload requires a new version, never an in-place change.

---

## 6. Database Architecture

**Engine:** Supabase PostgreSQL. **ORM:** Drizzle (schema + queries), isolated in `packages/database`. **Access from Workers** via the Supabase serverless-friendly pooler (no raw per-request TCP).

### Schema organization
One PostgreSQL **schema per bounded context** (e.g., `identity`, `billing`, `marketing`, `crm`, `pipeline`, `provider`, `automation`, `ai`, `analytics`, `audit`, `notification`). Benefits: clear ownership, per-schema grants, RLS policies scoped by domain, and physical enforcement of "no cross-context table reads."

### Universal table conventions (every table)
| Column | Type | Purpose |
|---|---|---|
| `id` | `text` (ULID/UUID v7) | Non-sequential PK (no enumeration; time-sortable) |
| `organization_id` | `text` | Tenant root — RLS anchor |
| `workspace_id` | `text` | Tenant scope — RLS anchor |
| `created_at` | `timestamptz` | Insert time |
| `updated_at` | `timestamptz` | Last update |
| `created_by` / `updated_by` | `text` | Actor (user or system principal) |
| `deleted_at` | `timestamptz` (nullable) | **Soft delete** — never hard-deleted from app paths |
| `version` | `integer` | Optimistic concurrency + change versioning |

### Relationships
- Tenancy: `Organization 1—* Workspace 1—* {all workspace-scoped aggregates}`.
- CRM↔Pipeline: `Contact 1—* Deal`.
- Marketing: `Campaign 1—* Conversion`, `Visitor 1—* Touchpoint` (append-only).
- Billing: `Organization 1—1 Subscription 1—* Invoice`.
- All FKs carry tenancy columns to keep RLS composable and joins tenant-safe.

### Indexes (policy)
- Every tenant-scoped query is served by a composite index leading with `(workspace_id, …)`.
- Time-series/read-model tables index `(workspace_id, occurred_at)`.
- Natural-key uniqueness for idempotency: e.g., `unique(workspace_id, external_event_id)`.
- Foreign keys are indexed. Partial indexes exclude soft-deleted rows (`where deleted_at is null`).

### Audit
- Dedicated append-only `audit.audit_log` (who, what, when, before/after hash, correlation id). Written by the Security context via domain events; **never updated or deleted**. Backed by RLS so a tenant sees only its own audit trail; a platform-admin role sees all.

### History / versioning
- **Change history** via companion `*_history` tables (append-only) populated on each mutating operation, capturing the prior `version`. This restores the auditability Liberty lost by overwriting rows in place (Lesson LT: `EventForward` had no attempt history).
- Optimistic concurrency via the `version` column; a mismatched version rejects the write.

### Soft delete
- Standard `deleted_at`. All read models and RLS policies exclude soft-deleted rows by default. Hard deletion is a privileged, audited, out-of-band operation (compliance/erasure requests only), never reachable from ordinary application code.

---

## 7. Multi-Tenant Model

### Hierarchy
```
Organization  (billing & top-level tenant)
   └── Workspace  (isolation boundary for data & operations)
          └── Member  (User ↔ Workspace with a Role)
```
Zenno adds an **Organization** tier above the workspace (Liberty had only Workspace). Billing and cross-workspace administration live at the Organization; data isolation lives at the Workspace.

### Members & ownership
- A `User` (Supabase Auth identity) can belong to **many** workspaces across **many** organizations via `Member` rows (N:N) — explicitly avoiding Liberty's 1-user-1-workspace limitation.
- Each Organization has at least one `OWNER`. Ownership is transferable and audited.

### RBAC
| Role | Scope | Capabilities (summary) |
|---|---|---|
| `OWNER` | Organization | Everything, incl. billing, deletion, ownership transfer |
| `ADMIN` | Workspace | Manage members, settings, connections, automations |
| `MEMBER` | Workspace | Operate day-to-day; no destructive/admin actions |
| `ANALYST` | Workspace | Read + analytics + Copilot; no config changes |
| `SERVICE` | Machine | Scoped API-key principal for ingestion/integration |

Permissions are evaluated by a central RBAC evaluator in `packages/security` (role → permission set → resource action), independent of RLS. **Both** must pass (defense in depth): RBAC in the application layer, RLS in the database.

### Isolation (Zero Trust tenancy)
- **RLS is the primary isolation mechanism.** Every workspace-scoped table has policies keyed on `organization_id`/`workspace_id` derived from the verified JWT claims (`auth.jwt()`), so a tenant physically cannot read/write another tenant's rows — even with a bug in application query construction or a stolen API key scoped to a different tenant.
- **Application scoping is secondary**, not the guarantee. Every request resolves a `TenantContext` (org + workspace + role) once, at the edge, and threads it through the application layer.
- Cross-tenant platform operations use a distinct, audited `platform_admin` role with explicit policies — never by disabling RLS.

---

## 8. Security Architecture

### Authentication
- **Humans:** Supabase Auth (email/password, OAuth, magic link), issuing short-lived JWT access tokens + refresh tokens, optional **MFA/TOTP**. Refresh, email verification, and login rate limiting are provided by Supabase — closing Liberty's accepted auth gaps by design.
- **Machines (ingestion/integration):** project/workspace **API keys** in the form `zk_live_<random>`, stored as a **hash** for O(1) lookup plus an **encrypted** copy for one-time controlled re-display. Verified by a dedicated edge middleware, distinct from the human path (Liberty's two-auth pattern, preserved).

### Authorization
- **RBAC** (application) + **RLS** (database), both required. See §7.
- Every side-effectful action additionally checks Billing **entitlements** and Feature **flags**.

### RLS
- Enabled on every tenant table. Policies derive tenancy from verified JWT claims. Service principals get narrowly scoped policies. Platform admin is a separate, audited role. RLS policy definitions are versioned artifacts owned by the Security context.

### Zero Trust
- No implicit trust: every request (including internal worker-to-DB) is authenticated and tenant-scoped. Workers authenticate to Supabase with least-privilege credentials. Queue messages carry signed tenant context; consumers re-establish and re-verify `TenantContext` rather than trusting the message blindly.

### Encryption
- **In transit:** TLS everywhere (edge-terminated).
- **At rest:** Supabase-managed encryption for the database; sensitive PII fields additionally encrypted at the application layer using keys from **Supabase Vault/KMS** (never `.env`), following Liberty's "encrypt at rest, hash only at send" pattern — but with managed key custody.
- **PII to external platforms:** hashed (SHA-256 of normalized value) transiently at send time, never persisted in hashed form alongside the plaintext.

### Secrets
- All secrets (provider credentials, signing keys, encryption keys) live in **Supabase Vault** and **Cloudflare Worker secrets**. `packages/config` exposes typed accessors; no secret is ever read from a committed file. `.env.example` documents names only, sectioned (Frontend · Backend · Workers · Google · OpenAI · Anthropic · Stripe · Mercado Pago · WhatsApp).

### Rate limiting
- **Per-IP** and **per-tenant/project** limits enforced at the edge using **Durable Objects** (strongly consistent counters per key) — replacing Liberty's Redis fixed-window. Auth endpoints are rate-limited (Liberty gap closed). Policy is fail-open only for strictly secondary protections, fail-closed for authentication.

### Audit log
- Append-only, tamper-evident (hash-chained entries), tenant-scoped via RLS, covering all privileged and side-effectful actions (credential changes, key rotation, role changes, authorizations, deletions). Owned by Security (§3).

### Security headers
- Standard hardening headers on all responses (HSTS, `X-Content-Type-Options`, `X-Frame-Options`/frame-ancestors, `Referrer-Policy`, CSP for `apps/web`). Public ingestion CORS is permissive **by design** (arbitrary customer origins), with real authorization in-handler; admin/dashboard CORS is restricted to known origins. This distinction is documented to avoid Liberty's "CORS looks like the gate" confusion.

---

## 9. AI Runtime

The AI Runtime (§3 #20) is the **only** context permitted to call LLM providers. It is provider-agnostic, asynchronous, flag-gated, and produces append-only artifacts.

### LLM abstraction
- A single `LanguageModel` port defines the capabilities Zenno needs (completion, chat, structured output, embeddings, tool/function calling, streaming). Concrete adapters implement it per provider.
- **Model routing:** a router selects provider+model per task from policy (capability, cost ceiling, latency target, data-residency, availability), with automatic failover across providers (Liberty's forwarder-resilience pattern applied to LLMs: timeout + retry + circuit breaker per provider).

### Providers
- **OpenAI**, **Anthropic**, **Google (Gemini)** at launch; the abstraction admits future providers without touching callers. Provider selection is never hard-coded in a domain context.

### Prompt registry
- Prompts are **versioned, named, typed artifacts** (input schema + output schema via Zod, stored and referenced by id/version), not string literals scattered in code. Every reasoning run records which prompt version and model produced it — reproducibility and audit.

### Context engine
- Assembles the working context for a reasoning run: retrieves relevant knowledge from the **Brain** (embeddings + structured facts), applies tenancy filters (a run only ever sees its own tenant's data), and composes a bounded, token-budgeted context window.

### Memory
- The Brain owns durable memory (append-only `MemoryEntry` + embeddings). The AI Runtime reads memory through the context engine and writes new memory back via events (`MemoryWritten`), never by mutating existing entries.

### Reasoning pipeline
```mermaid
flowchart LR
    Trig["Trigger (event / Copilot request)"] --> Ctx["Context Engine (Brain retrieval + tenancy filter)"]
    Ctx --> Prompt["Prompt Registry (versioned, typed)"]
    Prompt --> Route["Model Router (policy + failover)"]
    Route --> Exec["Reasoning Run (timeout · retry · circuit breaker)"]
    Exec --> Valid["Structured-output validation (Zod)"]
    Valid --> Art["Append-only artifact (recommendation / summary / prediction)"]
    Art --> Ev["ReasoningCompleted event"]
```
- **Governance:** every run is bounded (token/cost/time budgets), fully traced (prompt+model+inputs hash+outputs), and produces evidence consumed by the Executive Engine's Decision Trace (§12). No reasoning run performs a side-effect directly; it can only *propose* actions that flow through Copilot authorization (§13) and Automation (§14).

---

## 10. Provider Layer

The Provider Layer (`packages/providers` + the Provider context) is the **single anti-corruption boundary** to the outside world. No other context calls an external SDK/HTTP API. Every provider implements a common port set: `authorize/connect`, `sync` (inbound), `deliver` (outbound), `verifyCredential`, `healthcheck`.

| Provider | Direction | Purpose |
|---|---|---|
| **Google** | in/out | Ads, GA4, GTM, Search Console, Merchant Center, Business Profile (see §11) |
| **Meta** | out | Conversions API, catalog/audience signals |
| **TikTok** | out | Events API |
| **LinkedIn** | out | Conversions API |
| **Microsoft** | out | Ads / UET offline conversions |
| **WhatsApp** | in/out | Messaging, click-to-chat, delivery/read receipts |
| **Stripe** | in/out | Subscriptions, invoices, webhooks (Billing) |
| **Mercado Pago** | in/out | Payments, subscriptions, webhooks (Billing, LatAm) |
| **Email** | out | Transactional + digest delivery (Notification Center) |
| **Storage** | in/out | Object storage (Supabase Storage / R2) for assets, exports |

**Cross-cutting provider rules**
- **Credentials** are stored as references to Vault secrets, never inline; delivery uses least-privilege scopes.
- **Idempotency:** every outbound delivery is keyed by a natural id; retried delivery never duplicates (store-first + unique receipt, Liberty pattern translated).
- **Resilience:** per-provider circuit breaker + retry; exhausted deliveries land in the Task Engine DLQ with replay.
- **Inbound webhooks** are signature-verified at the edge, tenant-resolved, then converted to canonical events — external shapes never leak inward.

---

## 11. Marketing Platform

Marketing Intelligence (§3 #6) consumes the Provider Layer's Google/Meta/etc. capabilities to own marketing **facts** and attribution.

| Capability | Role in Zenno |
|---|---|
| **Google Ads** | Campaign/spend ingestion + **offline conversion upload** (click-id keyed) |
| **GA4** | Measurement Protocol delivery + report ingestion |
| **GTM** | Server/container context for tag & consent alignment |
| **Search Console** | Organic query/impression/position ingestion |
| **Merchant Center** | Product/feed performance signals |
| **Business Profile** | Local presence & engagement signals |
| **Conversion API** (Meta/TikTok/LinkedIn/MS) | Server-side conversion delivery, deduplicated with client events |
| **Offline Conversions** | Bridge CRM/Pipeline outcomes (deal won) back to ad platforms as conversions |

**Architecture:** ingestion is store-first (fact written to `marketing.*` before any downstream), conversions and touchpoints are **append-only** to allow retroactive re-attribution across models, and all outbound conversion delivery flows through the Provider Layer with idempotent receipts. Attribution models are a **registry** (config-driven), extensible without touching the pipeline (Liberty's registry pattern, preserved).

---

## 12. Executive Intelligence

The Executive Engine (§3 #9) turns facts + Brain context into governed **proposals**, each fully explainable.

| Component | Definition |
|---|---|
| **Business KPIs** | Canonical, versioned KPI definitions materialized from Analytics read models |
| **Predictions** | Point predictions (e.g., churn, LTV) from AI Runtime, stored append-only with confidence |
| **Forecast** | Time-series projections (revenue, spend, pipeline) with intervals |
| **Recommendations** | Proposed actions (budget shift, follow-up, workflow) — proposals only, never auto-executed |
| **Health Score** | Composite, explainable score per workspace/campaign/pipeline |
| **Executive Summary** | Periodic natural-language brief generated by AI Runtime over the above |
| **Decision Trace** | The full lineage of a recommendation: inputs → evidence → reasoning run (prompt+model version) → output |
| **Evidence Engine** | Collects and links the concrete facts/metrics/events that justify each recommendation |

**Invariant:** every recommendation is reproducible and auditable. A recommendation with no Decision Trace is invalid and cannot be surfaced. Recommendations become actions **only** through Copilot authorization (§13) → Automation (§14).

```mermaid
flowchart LR
    Facts["Analytics KPIs + Marketing facts"] --> Ev["Evidence Engine"]
    Brain["Brain context/memory"] --> Reason["AI Runtime reasoning"]
    Ev --> Reason
    Reason --> Rec["Recommendation + Confidence"]
    Ev --> Trace["Decision Trace"]
    Reason --> Trace
    Rec --> Copilot["Copilot (human authorization)"]
```

---

## 13. Copilot

The Copilot (§3 #10) is the conversational surface and the **human authorization gateway** — the only place AI proposals become authorized actions.

- **Conversation lifecycle:** `opened → active → awaiting-authorization → resolved/closed`, each transition eventful and audited. Conversation working state (turn context, pending actions) lives in a **Durable Object** for consistency; durable history lives in Postgres.
- **Actions:** the Copilot surfaces **SuggestedAction**s derived from Executive recommendations. An action carries its Decision Trace and a required authorization scope.
- **Suggestions & notifications:** proactive nudges are delivered through the Notification Center; the Copilot never acts on them silently.
- **Decision explanations:** any recommendation can be expanded into its evidence + reasoning lineage in plain language.
- **Trust model:** actions are classified by reversibility and blast radius. Low-risk/reversible actions may be pre-authorized within explicit policy; anything irreversible, outward-facing, or spending money **always** requires explicit per-action human authorization (mirrors the platform's safety posture). Every authorization is a first-class, audited `AuthorizationGrant`.

---

## 14. Automation

Automation (§3 #11) executes **only** governed, authorized actions; Task Engine (§3 #12) is the async substrate.

| Component | Definition |
|---|---|
| **Workflow Engine** | Declarative workflows: trigger → conditions → steps; each step is an idempotent, authorized action |
| **Task Queue** | **Cloudflare Queues** — one durable async substrate for the whole platform |
| **Triggers** | Event-driven (canonical events), manual (Copilot authorization), or scheduled |
| **Schedules** | **Cron Triggers** on `apps/workers` for recurring workflows/digests |
| **Retries** | Native queue retry with bounded backoff; per-step retry policy |
| **Dead Letter** | Native DLQ for exhausted jobs, with **Replay** (idempotent re-enqueue) and alerting |

**Rules:** producer (HTTP) and consumer (workers) are **separate deployments** — never the same runtime (directly correcting Liberty's in-process-worker debt). Every automated action is idempotent, tenant-scoped, entitlement-checked, flag-gated, and audited. Money-moving or irreversible steps require a prior `AuthorizationGrant`.

---

## 15. Event Architecture

### Canonical events
- Defined once in `packages/shared`, versioned, immutable, past-tense. Envelope: `{ id, name, version, organizationId, workspaceId, correlationId, causationId, occurredAt, actor, payload }`.

### Transactional outbox
- To guarantee "event iff committed," writes and their events are persisted in the **same transaction** (aggregate write + `outbox` row). A relay publishes outbox rows to **Cloudflare Queues** after commit. This removes the dual-write hazard and preserves store-first semantics.

### Publishers & subscribers
- **Publishers:** any context, via its aggregates, after commit.
- **Subscribers:** `apps/workers` consumers, resolved per event type. Delivery is at-least-once; consumers are **idempotent** (natural-key dedupe). Correlation/causation IDs thread through every hop (HTTP → outbox → queue → consumer → provider), giving full traceability across async boundaries (Liberty's correlation-id success, generalized).

```mermaid
flowchart LR
    Agg["Aggregate write (tx)"] --> OB[("outbox (same tx)")]
    OB --> Relay["Outbox relay"] --> Q[["Cloudflare Queues (event bus)"]]
    Q --> C1["Consumer: Brain"]
    Q --> C2["Consumer: Executive Engine"]
    Q --> C3["Consumer: Automation"]
    Q --> C4["Consumer: Analytics"]
    Q --> C5["Consumer: Notification Center"]
    Q -->|exhausted| DLQ[("DLQ + Replay")]
```

---

## 16. Deployment

| Concern | Decision |
|---|---|
| **Compute** | Cloudflare Workers: `apps/api` (HTTP/webhooks/RPC), `apps/workers` (consumers/cron/AI). Separate Worker deployments with distinct bindings. |
| **Frontend** | `apps/web` (Next.js 15) deployed to Cloudflare (Workers/Pages runtime), RSC-first. |
| **Data** | Supabase (Postgres, Auth, Storage, Realtime, Vault) — managed. |
| **CI/CD** | GitHub Actions: **Lint · Typecheck · Test · Build** on every PR; deploy stages gated on green. |
| **Secrets** | Cloudflare Worker secrets + Supabase Vault; injected at deploy, never committed. |
| **Preview** | Per-PR preview deployments (ephemeral Workers + preview Supabase branch) for `apps/web` and `apps/api`. |
| **Production** | Versioned Worker deploys via Wrangler; atomic promotion. |
| **Rollback** | Native Worker version rollback (instant). DB migrations are **additive/backward-compatible** (new columns nullable), so code rollback is safe without schema rollback (Liberty discipline, retained). |
| **Migrations** | Drizzle Kit (`generate`/`migrate`) run as a gated CI step. **Phase 1 configures the tooling but creates no migrations.** |
| **Build metadata** | Every deploy injects commit SHA + build time, exposed via `/version` (Liberty's good habit, retained). |

---

## 17. Scalability

- **Statelessness first:** Workers scale horizontally by default; no sticky state in compute.
- **Caching:** **KV** for hot, read-mostly data (flags, config, resolved entitlements) with short TTL and event-driven invalidation; HTTP caching at the edge for public/static reads.
- **Queues:** all heavy/async work offloaded to Cloudflare Queues; ingestion stays fast (store-first) and never blocks on downstream or AI.
- **Durable Objects:** strongly-consistent per-key state — rate-limit counters, sequence generators, conversation state — replacing Liberty's Redis/in-memory state that couldn't span replicas.
- **KV vs DO vs PG decision rule:** ephemeral hot reads → KV; consistent per-key coordination → DO; system of record → Postgres.
- **CDN/Edge:** static assets and cacheable responses served from the edge; compute runs close to users.
- **Database scaling:** connection pooling (Supabase pooler/Hyperdrive), read-optimized materialized read models in `analytics`, partitioning of high-volume append-only tables by time where needed.

---

## 18. Observability

Observability is scaffolded from day one (Observability First), not added later.

| Pillar | Decision |
|---|---|
| **Metrics** | Emitted to an **external sink** (Cloudflare Analytics Engine / OTLP) — never in-process counters (Liberty's key debt). Real time-windows, aggregatable across all Worker isolates. |
| **Tracing** | Distributed traces with spans across HTTP → outbox → queue → consumer → provider, correlated by `correlationId`/`causationId`. |
| **Structured logs** | JSON logs on every request/job with tenant, correlation, route, latency, outcome. |
| **Alerts** | Rule-based alerts (error rate, DLQ depth, queue lag, breaker open, provider failure) raised by the Observability context; delivered via Notification Center. |
| **Health** | `/health` (deep), `/health/ready` (dependencies), `/health/live` (self), `/version` (build). Readiness gates traffic. |
| **Telemetry** | Provider-agnostic telemetry abstraction; OTLP exporter as the concrete implementation. Usage/cost telemetry for AI runs is first-class. |

---

## 19. Architecture Rules

These rules are **enforced** (ESLint import boundaries, dependency-cruiser, TypeScript project references, CI checks). Violations fail the build.

### Allowed / forbidden imports
- `apps/*` → may import any `packages/*`. ✅
- `packages/*` → **must never** import `apps/*`. ❌
- Domain layer → **must never** import Hono, Drizzle, Supabase, provider SDKs, or `fetch`. ❌
- External SDK/HTTP calls → allowed **only** in `packages/providers` and the AI Runtime. Everywhere else ❌.
- A bounded context → **must never** import another context's `domain`/`infrastructure`. Cross-context only via `packages/shared` contracts (events/read models). ❌
- `ui` → **must never** import `database`/`providers`/`security`. ❌

### Dependency rules
- Dependencies point inward (Clean Architecture). Infrastructure implements domain ports.
- No circular dependencies (packages or modules).
- Package layering order is fixed: `types → utils → shared → config → {database, security, providers} → apps`.

### Layer isolation
- Each context module has `domain/`, `application/`, `infrastructure/`, `interface/`. Cross-layer calls only inward. The interface layer holds no business logic; the domain layer holds no I/O.

### Module ownership
- Exactly one context owns each table/schema and each canonical fact. Others read via events or published read models. Writing across ownership boundaries is forbidden.
- Every canonical event and every RLS policy has a named owning context.

---

## 20. Architecture Decision Records

> Format per decision: **Context → Alternatives → Decision → Trade-offs → Long-term impact.** These are binding.

### ADR-Z01 — Cloudflare Workers + Hono (stateless edge) as the compute model
- **Context:** need global low latency, elastic scale, and no server ops.
- **Alternatives:** Node/NestJS on containers (Liberty's model); serverless functions on another cloud.
- **Decision:** Hono on Cloudflare Workers; all state externalized (Postgres/DO/KV/Queues).
- **Trade-offs:** no long-lived process, CPU-per-request limits, no in-process background worker — forces cleaner separation but rules out some familiar patterns.
- **Long-term impact:** horizontal scale is free; the whole platform is designed around statelessness (§17), permanently avoiding Liberty's in-process-worker and in-memory-metrics debts.

### ADR-Z02 — Supabase (Postgres + Auth + RLS + Storage + Realtime + Vault) as the data & identity backbone
- **Context:** need managed Postgres, real auth, tenant isolation, secrets custody, and change streams.
- **Alternatives:** self-hosted Postgres + Redis + bespoke auth (Liberty); assorted managed pieces stitched together.
- **Decision:** Supabase as the integrated backbone; RLS as the isolation guarantee.
- **Trade-offs:** coupling to Supabase primitives; must design within RLS/pooler constraints.
- **Long-term impact:** eliminates entire debt classes (refresh tokens, email verification, secrets-in-env, app-only tenant isolation) by construction.

### ADR-Z03 — Drizzle, isolated in `packages/database`, behind repository ports
- **Context:** need type-safe SQL without leaking the ORM into business logic.
- **Alternatives:** Prisma (Liberty); query builder used directly in services (Liberty's coupling).
- **Decision:** Drizzle, accessed only through repository interfaces; domain never imports Drizzle.
- **Trade-offs:** an abstraction layer to maintain.
- **Long-term impact:** business logic is ORM-agnostic and unit-testable; swapping/evolving persistence is local (fixes Liberty LT-09).

### ADR-Z04 — RLS as the primary tenant-isolation mechanism (RBAC as secondary)
- **Context:** multi-tenant SaaS where a cross-tenant leak is catastrophic.
- **Alternatives:** application-only `WHERE workspace_id` (Liberty); one database per tenant.
- **Decision:** RLS in Postgres + RBAC in the app; both required (defense in depth).
- **Trade-offs:** RLS policies add complexity and must be tested; queries must carry tenancy.
- **Long-term impact:** isolation survives application bugs and stolen keys — a categorical security upgrade over Liberty (fixes LT-05).

### ADR-Z05 — Cloudflare Queues + separate consumer Worker as the sole async substrate
- **Context:** async delivery, retries, DLQ, and background reasoning without blocking ingestion.
- **Alternatives:** BullMQ/Redis with worker in the API process (Liberty); synchronous processing.
- **Decision:** Cloudflare Queues (native retry/DLQ) with `apps/workers` as an isolated deployment.
- **Trade-offs:** at-least-once delivery demands idempotent consumers; less low-level control than BullMQ.
- **Long-term impact:** independent scaling of async work; permanently separates HTTP and background compute (fixes LT-04).

### ADR-Z06 — AI as an asynchronous, provider-agnostic runtime, never on a critical write path
- **Context:** AI-native product that must stay fast, reproducible, and vendor-flexible.
- **Alternatives:** inline LLM calls in request handlers; single-provider lock-in.
- **Decision:** a dedicated AI Runtime with an LLM abstraction, prompt registry, model routing/failover, and append-only outputs; all runs async and flag-gated.
- **Trade-offs:** added indirection; eventual (not immediate) availability of AI outputs.
- **Long-term impact:** ingestion latency is independent of AI; providers are swappable; every reasoning run is auditable (extends Liberty's "intelligence off the critical path" pattern to real LLMs).

### ADR-Z07 — Event-driven contexts with a transactional outbox
- **Context:** decoupled contexts that must integrate reliably without dual-write bugs.
- **Alternatives:** synchronous cross-context calls; publish-then-commit (dual write).
- **Decision:** contexts integrate via canonical events; events are written in the same transaction as the aggregate (outbox) and relayed after commit.
- **Trade-offs:** eventual consistency; an outbox relay to operate.
- **Long-term impact:** reliable, replayable integration; no lost or phantom events; clean context boundaries.

### ADR-Z08 — pnpm + Turborepo monorepo with enforced dependency boundaries
- **Context:** many apps/packages that must stay decoupled and build fast.
- **Alternatives:** npm without workspaces (Liberty); polyrepo.
- **Decision:** pnpm workspaces + Turbo, with lint-enforced import boundaries and a unified quality gate.
- **Trade-offs:** monorepo tooling to maintain.
- **Long-term impact:** consistent standards, incremental builds, and architecturally enforced isolation from day one (fixes Liberty's manual/partial gate and unworkspaced repo).

### ADR-Z09 — Soft delete + append-only history + hash-chained audit as universal data policy
- **Context:** compliance, debuggability, and reversibility.
- **Alternatives:** in-place overwrite (Liberty's `EventForward`); hard deletes.
- **Decision:** `deleted_at` soft delete, `*_history` companions, and a tamper-evident audit log everywhere.
- **Trade-offs:** more storage; queries must exclude soft-deleted rows.
- **Long-term impact:** full auditability and safe reversibility; erasure is a deliberate, audited exception (fixes Liberty's lost attempt history).

### ADR-Z10 — YAGNI-disciplined extensibility
- **Context:** Liberty accumulated "ready but not connected" infrastructure (guards, breakers, flags) that became dead weight.
- **Alternatives:** build all extension points up front "just in case."
- **Decision:** build a registry/breaker/flag/policy **only when a real consumer exists**; extension points are added with their first use.
- **Trade-offs:** occasional refactor when a second implementation appears.
- **Long-term impact:** less latent code, clearer intent, lower cognitive load (encodes Liberty's cheapest lesson).

---

## Appendix A — Canonical glossary
- **Organization / Workspace / Member:** tenancy tiers and membership (§7).
- **TenantContext:** resolved `{ organizationId, workspaceId, role, principal }` threaded through every request/job.
- **Canonical Event:** versioned, immutable, past-tense integration fact (§15).
- **Decision Trace / Evidence:** the reproducible lineage behind a recommendation (§12).
- **AuthorizationGrant:** an audited human approval that turns a proposal into an allowed action (§13).
- **Provider port:** the common interface every external integration implements (§10).

## Appendix B — Naming conventions
- **Packages:** `@zenno/<name>` (e.g., `@zenno/database`).
- **DB:** `snake_case`; one schema per context; tables plural; ids are ULID/UUIDv7 text.
- **Events:** `PascalCase` past-tense + version (`ConversionRecorded.v1`).
- **Env vars:** `SCREAMING_SNAKE_CASE`, sectioned by domain in `.env.example`.
- **Modules:** `apps/<app>/src/modules/<context>/{domain,application,infrastructure,interface}`.

---

### Conformance & status
This constitution is **complete and definitive** for architectural purposes: a senior engineer can build Zenno Enterprise from it without asking architectural questions. It contains no application code, no scaffold, and no repository changes. **Liberty Tracker remains 100% untouched.**

**Next gate:** Phase B (Bootstrap) begins only after (1) explicit CTO approval of this document and (2) reconnection to the `zenno-enterprise` repository. Phase B implements **infrastructure only** per the approved Phase-1 scope; no business module in §§9–14 is built until its own phase is authorized.
