# ZENNO ENTERPRISE — ARCHITECTURE DECISION LOG

> **Purpose:** the chronological, append-only record of every architecture-impacting decision. This log is the *history*; `ZENNO_ENTERPRISE_BASELINE_v1.0.md` is the *current state*. Two years from now, this file explains **why** each decision was made.
>
> **Governance rules (binding from Baseline v1.0):**
> 1. No feature enters without an ADR when it impacts architecture.
> 2. No module breaks the boundaries defined in the Baseline.
> 3. No code is accepted without passing the architectural fitness tests (import rules, layer isolation, RLS tests).
> 4. Every relevant change updates this log.
>
> **Entry format (append new entries at the top of the Log):**
> ```
> Date:      YYYY-MM-DD
> Decision:  <one line>
> Reason:    <why>
> Status:    Proposed | Accepted | Superseded (by Z-xxx) | Deprecated | Rejected
> ADR:       Z-0xx
> ```
> **Rules for this file:** entries are append-only; never edit a past decision — supersede it with a new entry that references the old ADR. ADR ids are permanent and never reused. `Status` may be updated in place only to `Superseded`/`Deprecated` with a pointer to the replacing ADR.

---

## Log (newest first)

```
Date:      2026-07-10
Decision:  Engineering directive — "Optimize for the next engineer, not the current engineer." Every decision must ease the work of the next person or AI entering the project: favor clarity, consistency, and adequate documentation over clever-but-opaque solutions, even technically sophisticated ones. Complements Engineering Principle v1.0 (Z-026).
Reason:    Long-lived consistency and maintainability depend on readability for future contributors (human or AI); sophistication that only the author understands is a liability.
Status:    Accepted
ADR:       Z-027
```
```
Date:      2026-07-10
Decision:  Engineering Principle v1.0 — "Every line of code must earn its existence." Before writing code, one must answer: what problem it solves · which Baseline doc justifies it · is there a simpler solution · does it add or remove complexity · would anyone miss it in 2 years. Guiding motto "Build Less. Build Better." (default: improve the existing over adding new). Engineering North Star: predictable architecture · low accidental complexity · high observability · security by default · sustainable evolution. Definition of Done (Engineering): works correctly · conforms to Baseline · passes Quality Gate · documented when needed · adds no unnecessary tech debt · understandable by another engineer without verbal explanation.
Reason:    Codifies the implementation philosophy so the Engineering Program stays consistent with the architecture's discipline; prevents shortcut-driven drift and feature sprawl.
Status:    Accepted
ADR:       Z-026
```
```
Date:      2026-07-10
Decision:  AI Collaboration Policy — any AI (Claude/ChatGPT/other) must obey Baseline, Decision Log, ADRs, PR Template, and Implementation Checklist; no AI may invent new architecture during implementation. Architectural change requires: RFC → impact review → approved ADR → Baseline update → only then implement.
Reason:    The system will be built with AI assistance; without a policy, agents drift and silently mutate architecture. This forces every architectural change through governance.
Status:    Accepted
ADR:       Z-025
```
```
Date:      2026-07-10
Decision:  ADR immutability — an approved ADR is never modified. A changed decision creates a NEW ADR that explicitly references the prior one; the old ADR remains; the Decision Log records the supersession.
Reason:    Preserves the full architectural history so future engineers can trace why each decision was made and later changed.
Status:    Accepted
ADR:       Z-024
```
```
Date:      2026-07-10
Decision:  Architecture Freeze v2.0 — from PR-001 onward, no code enters the project unless it simultaneously conforms to ZENNO_ENTERPRISE_BASELINE_v1.0.md, ARCHITECTURE_DECISION_LOG.md, IMPLEMENTATION_CHECKLIST.md, and PULL_REQUEST_TEMPLATE.md. These four are the official governance set.
Reason:    Locks the approved architecture and process as binding gates; the project moves to an Engineering Governance model.
Status:    Accepted
ADR:       Z-023
```
```
Date:      2026-07-10
Decision:  Phase B executes as five gated micro-phases (B.1 Repository · B.2 Cloud Infra · B.3 Supabase · B.4 Shared Packages · B.5 Frontend), each ending in a mandatory STOP; architectural governance rules 1–4 become binding.
Reason:    Smaller gated increments lower rework risk and keep each step reviewable; the biggest remaining risk is discipline, not technique — governance rules protect boundaries over years.
Status:    Accepted
ADR:       Z-022
```
```
Date:      2026-07-10
Decision:  Strict consistency-tier storage policy — KV only for tolerant reads; entitlement checks and kill-switches read from Postgres/Durable Objects (immediate).
Reason:    KV is eventually consistent (~60s); gating billing/security on it risks delayed revocation. Consistency-sensitive reads must be immediate.
Status:    Accepted
ADR:       Z-021
```
```
Date:      2026-07-10
Decision:  Module taxonomy corrected — 13 bounded contexts + 6 platform services; remove "Executive Intelligence surfaces"; AI Runtime is a platform capability, not a domain.
Reason:    The original flat "20 modules" conflated cross-cutting services with domains, padded the count, and smeared reasoning ownership.
Status:    Accepted
ADR:       Z-020
```
```
Date:      2026-07-10
Decision:  Mandatory RLS test strategy in CI, covering both the edge-JWT path and the worker GUC path, with SECURITY DEFINER helpers and indexed tenancy from the first migration.
Reason:    RLS is the isolation guarantee; unverified policies are silent tenant leaks. Must prove isolation continuously, including async paths.
Status:    Accepted
ADR:       Z-019
```
```
Date:      2026-07-10
Decision:  Architecture boundaries enforced at compile time (TS project references) plus a non-skippable CI fitness gate (dependency-cruiser + architecture test).
Reason:    Lint-only boundaries are bypassable; over 20 modules and years, boundaries erode without mechanical enforcement.
Status:    Accepted
ADR:       Z-018
```
```
Date:      2026-07-10
Decision:  Adopt Cloudflare Workflows for durable, resumable orchestration instead of a bespoke Workflow Engine; Queues remain event fan-out, Durable Objects remain per-key coordination.
Reason:    Worker CPU/duration limits break long multi-step runs; reinventing durable execution is avoidable debt.
Status:    Accepted
ADR:       Z-017
```
```
Date:      2026-07-10
Decision:  Replace the single provider port with capability-typed provider families (ConversionSink, AdInsightsSource, TagManager, PaymentProcessor, MessagingChannel, EmailSender, ObjectStore) sharing only lifecycle mixins.
Reason:    One port for Stripe + Google Ads + WhatsApp is a leaky, lowest-common-denominator abstraction; capability families keep "add provider without touching existing code" true within a family.
Status:    Accepted
ADR:       Z-016
```
```
Date:      2026-07-10
Decision:  Provider OAuth/credential lifecycle owned by the Connection aggregate — envelope-encrypted refresh token, DO-cached access token, auto-refresh, revocation, re-consent, rotation, health.
Reason:    OAuth refresh/rotation/revocation were unspecified (Liberty's exact pain); silent credential expiry breaks integrations.
Status:    Accepted
ADR:       Z-015
```
```
Date:      2026-07-10
Decision:  Envelope encryption for sensitive data — per-record DEK wrapped by a Vault/KMS KEK, key_version column; rotation re-wraps DEKs; crypto-shredding powers right-to-erasure.
Reason:    A single global key cannot be rotated without mass re-encryption, and append-only data made erasure hard.
Status:    Accepted
ADR:       Z-014
```
```
Date:      2026-07-10
Decision:  Cell architecture + global Tenant Locator (org→cell,region), present from day one with a single-cell mapping.
Reason:    Pinning all state to one Postgres has no sharding path and walls the platform at ~10k–100k orgs; the locator indirection buys horizontal/regional scale for near-zero cost now.
Status:    Accepted
ADR:       Z-013
```
```
Date:      2026-07-10
Decision:  AI Privacy Gate — privacy-by-construction pipeline (classify → consent → minimize/redact → residency-route → reason → audit → retain/erase) before any prompt leaves the platform.
Reason:    Sending tenant PII to external LLMs without redaction/consent/residency is a GDPR/LGPD blocker for an AI-native product.
Status:    Accepted
ADR:       Z-012
```
```
Date:      2026-07-10
Decision:  Signed Tenant Token + GUC-based RLS re-entry for background workers; dedicated `worker` DB role with RLS enabled; service_role forbidden on tenant paths; per-message idempotency + replay protection + DLQ replay.
Reason:    Queue consumers using service_role would bypass RLS on the busiest data path, nullifying the platform's primary isolation guarantee.
Status:    Accepted
ADR:       Z-011
```
```
Date:      2026-07-10
Decision:  YAGNI-disciplined extensibility — build a registry/breaker/flag only when a real consumer exists.
Reason:    Liberty accumulated "ready but not connected" infrastructure that became dead weight; extension points ship with their first use.
Status:    Accepted
ADR:       Z-010
```
```
Date:      2026-07-10
Decision:  Universal data policy — soft delete + append-only *_history + hash-chained audit log.
Reason:    In-place overwrite lost history (Liberty's EventForward); compliance and reversibility require auditable, recoverable data.
Status:    Accepted
ADR:       Z-009
```
```
Date:      2026-07-10
Decision:  pnpm + Turborepo monorepo with enforced dependency boundaries and a unified quality gate.
Reason:    npm-without-workspaces (Liberty) gave no shared standards, no incremental build, and only manual gates.
Status:    Accepted
ADR:       Z-008
```
```
Date:      2026-07-10
Decision:  Event-driven contexts integrated via canonical events with a transactional outbox.
Reason:    Decoupled contexts must integrate reliably without dual-write bugs; outbox guarantees "event iff committed" and replayability.
Status:    Accepted
ADR:       Z-007
```
```
Date:      2026-07-10
Decision:  AI as an asynchronous, provider-agnostic runtime, never on a critical write path; append-only outputs; flag-gated.
Reason:    Keep ingestion fast and vendor-flexible; every reasoning run stays reproducible and auditable.
Status:    Accepted
ADR:       Z-006
```
```
Date:      2026-07-10
Decision:  Cloudflare Queues as the sole async substrate, with a separate consumer Worker deployment.
Reason:    Native retry/DLQ; permanently separates HTTP from background compute (fixes Liberty's in-process worker).
Status:    Accepted
ADR:       Z-005
```
```
Date:      2026-07-10
Decision:  RLS is the primary tenant-isolation mechanism; RBAC is the secondary (application) gate — both required.
Reason:    Application-only WHERE-scoping (Liberty) leaks tenants on a query bug or stolen key; RLS isolates at the database.
Status:    Accepted
ADR:       Z-004
```
```
Date:      2026-07-10
Decision:  Drizzle ORM isolated in packages/database behind repository ports; domain never imports the ORM.
Reason:    Business logic must be ORM-agnostic and unit-testable (fixes Liberty's service→ORM coupling).
Status:    Accepted
ADR:       Z-003
```
```
Date:      2026-07-10
Decision:  Supabase (Postgres + Auth + RLS + Storage + Realtime + Vault) as the data & identity backbone.
Reason:    Eliminates whole debt classes by construction (refresh tokens, email verification, secrets custody, DB-level isolation).
Status:    Accepted
ADR:       Z-002
```
```
Date:      2026-07-10
Decision:  Cloudflare Workers + Hono (stateless edge) as the compute model; all state externalized.
Reason:    Global low latency, elastic horizontal scale, no server ops; forces the clean statelessness Liberty lacked.
Status:    Accepted
ADR:       Z-001
```

---

## Pre-ADR process decisions (context, not architecture ADRs)

```
Date:      2026-07-10
Decision:  Liberty Tracker is a knowledge base, not a codebase — no code migrated; four Phase A artifacts produced read-only.
Reason:    Reuse hard-won patterns while keeping Zenno an independent platform free of Liberty's technical debt.
Status:    Accepted (Phase A closed)
ADR:       (process) PA-01
```
```
Date:      2026-07-10
Decision:  Architecture-first process — Constitution → Review RC1 → Amendments → Baseline v1.0 before any code.
Reason:    Fixing weaknesses on paper is far cheaper than after thousands of lines; achieved Readiness 9.4/10 pre-commit.
Status:    Accepted
ADR:       (process) PA-02
```

---

### Next expected entries (to be appended during Phase B, as decisions occur)
Examples that will require an ADR when made concrete: choice of ULID vs UUIDv7; specific Tenant Token signing algorithm; Turbo pipeline/caching topology; Supabase pooler mode specifics; test runner boundaries for RLS. None are decided yet — they will be logged here at decision time, per governance rule 1.
