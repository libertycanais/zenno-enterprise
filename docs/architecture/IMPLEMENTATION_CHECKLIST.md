# ZENNO ENTERPRISE — IMPLEMENTATION CHECKLIST

> **Purpose:** the mandatory pre-flight and exit gate for **every** Phase B micro-phase. No micro-phase may begin until its **Entry Criteria** all pass; none may be declared done until its **Exit / Quality Gate** all pass. This checklist is binding under Baseline v1.0 governance.
> **Golden rule:** if any *Entry Criterion* fails — especially **Workspace / Remote / Branch** — **STOP immediately** and do not write a single file. Report the failure and wait.

## Legend
`[ ]` = to verify · `[x]` = verified pass · `[!]` = FAILED (halt) · `[n/a]` = not applicable this phase

---

## 0 — Universal Preconditions (checked at the start of EVERY micro-phase)

- [ ] **Correct workspace**: `pwd` ends in `zenno-enterprise` (NOT `liberty-tracker`).
- [ ] **Correct remote**: `git remote -v` origin = `https://github.com/libertycanais/zenno-enterprise` (fetch+push).
- [ ] **Correct branch**: on the micro-phase feature branch (e.g., `feat/b1-repository-bootstrap`), not `main`.
- [ ] **Liberty Tracker untouched**: no operation in this session writes to the `liberty-tracker` repo.
- [ ] **Baseline loaded**: `ZENNO_ENTERPRISE_BASELINE_v1.0.md` present/referenced as the source of truth.
- [ ] **ADRs loaded**: ADR set Z-001…Z-022 available (Constitution §20 + Amendments).
- [ ] **Decision Log loaded**: `ARCHITECTURE_DECISION_LOG.md` present and writable for this phase's entries.
- [ ] **Knowledge annexes available**: Lessons Learned, Architecture Map, ADRs-from-Liberty, Migration Guide, RC1 Review, RC1 Amendments.
- [ ] **Scope lock**: only this micro-phase's *Allowed Scope* will be created; the *Forbidden* list is respected.
- [ ] **Governance rules acknowledged** (Baseline Part VIII): ADR-for-arch-change · no boundary breaks · fitness tests must pass · update the log.
- [ ] **PR discipline**: work happens on a dedicated branch and lands as a single PR (PR-00N) for this micro-phase.

> If **any** box in §0 cannot be checked, the micro-phase does not start.

---

## Process — one Pull Request per micro-phase (CTO-mandated, official order)

| PR | Micro-phase | Branch | Contains code? |
|---|---|---|---|
| **PR-001** | **Documentation Import** (Baseline, Decision Log, Checklist, Fase A annexes → `docs/architecture/`) | `chore/architecture-docs` | **No** — docs only |
| PR-002 | B.1 Repository Bootstrap | `feat/b1-repository-bootstrap` | Tooling only, no business |
| PR-003 | B.2 Cloud Infrastructure | `feat/b2-cloud-infrastructure` | Infra only |
| PR-004 | B.3 Supabase Foundation | `feat/b3-supabase-foundation` | Infra only |
| PR-005 | B.4 Shared Packages | `feat/b4-shared-packages` | Ports/interfaces only |
| PR-006 | B.5 Frontend Foundation | `feat/b5-frontend-foundation` | Shell only |

Each PR: green CI, updated Decision Log, a phase report (`Bx_*_REPORT.md`), and an explicit STOP for CTO approval before the next PR opens. Benefits: clean history · simpler review · easy rollback · organized CI · docs aligned with evolution.

**Tracking board (GitHub Projects / Kanban):** columns `Architecture Approved → Ready for Build → In Progress → Quality Gate → CTO Review → Done`; each micro-phase (Documentation Import, B.1…B.5) is one card flowing left to right.

**Mandatory PR body (governance rule, binding from PR-001):** every PR must contain — (1) Objective · (2) Allowed scope · (3) Forbidden scope · (4) ADRs impacted (or "None") · (5) Quality Gate result · (6) Baseline v1.0 compatibility · (7) Decision Log update. Enforced via `.github/PULL_REQUEST_TEMPLATE.md` (imported in PR-001). A PR missing any section fails CTO review.

### B.1 Go/No-Go gate — ALL eight must be true before any file is written
- [ ] `pwd` → `.../zenno-enterprise`
- [ ] `git remote -v` → `libertycanais/zenno-enterprise.git`
- [ ] branch `feat/b1-repository-bootstrap` created
- [ ] `IMPLEMENTATION_CHECKLIST.md` present in repo
- [ ] `ZENNO_ENTERPRISE_BASELINE_v1.0.md` present in repo
- [ ] `ARCHITECTURE_DECISION_LOG.md` present in repo
- [ ] `PROJECT_MANIFEST.md` loaded
- [ ] Pre-flight 100% green

(The first three are cleared by PR-001 Documentation Import landing first; docs presence is satisfied by that same PR.)

---

## B.1 — Repository Bootstrap  (PR-002; preceded by PR-001 Documentation Import)

### Entry criteria (all §0 +)
- [ ] Repository `zenno-enterprise` cloned locally and is the working directory.
- [ ] Repository is empty or contains only initial scaffolding to be replaced (verified by `ls`).
- [ ] `PROJECT_MANIFEST.md` / `README.md` / `docs/` (if present) read.
- [ ] Node + pnpm toolchain available and versions pinned decided (log as ADR if version policy is architectural).

### Allowed scope (nothing beyond this)
- [ ] pnpm workspace (`pnpm-workspace.yaml`, root `package.json`).
- [ ] Turborepo (optional) pipeline.
- [ ] TypeScript (strict, project references skeleton).
- [ ] ESLint (incl. import-boundary rules scaffold — enforcement teeth per ADR-Z18).
- [ ] Prettier.
- [ ] Husky + lint-staged.
- [ ] GitHub Actions: **lint · typecheck · test · build**.
- [ ] Vitest (unit) + Playwright (e2e) baseline config.
- [ ] Tailwind base config (tooling only; no UI).
- [ ] `apps/` structure: `web/`, `api/`, `workers/` (placeholders, no business code).
- [ ] `packages/` structure: `shared, providers, security, database, ui, types, config, utils, testing` (placeholders).
- [ ] `.env.example` (sectioned: Frontend · Backend · Workers · Google · OpenAI · Anthropic · Stripe · Mercado Pago · WhatsApp) — names only.
- [ ] `README.md` with full install instructions.
- [ ] `LICENSE`.
- [ ] `CONTRIBUTING.md`.
- [ ] `CODEOWNERS`.

### FORBIDDEN in B.1
- [ ] No database / Supabase / Auth / RLS.
- [ ] No Brain / AI Runtime / Marketing / Workspace / Google / Providers / Billing / Copilot / Automation.
- [ ] No business logic of any kind.
- [ ] No migrations.
- [ ] No secrets committed (only `.env.example` names).

### Exit / Quality Gate (all must be green)
- [ ] Repository organized per Baseline Part IV package layout.
- [ ] `pnpm lint` — green.
- [ ] `pnpm typecheck` — green.
- [ ] `pnpm test` — green (baseline tests, incl. a placeholder architecture-fitness test).
- [ ] `pnpm build` — green.
- [ ] CI (GitHub Actions) — green on the PR.
- [ ] Husky pre-commit + lint-staged active and verified.
- [ ] No business code present (manual confirmation).
- [ ] Compile-time boundary skeleton in place (ADR-Z18 groundwork).

### STOP protocol
1. [ ] Run the full Quality Gate; capture outputs.
2. [ ] Update `ARCHITECTURE_DECISION_LOG.md` with B.1 decisions (e.g., Turbo yes/no, TS version policy, id strategy if decided).
3. [ ] Produce `B1_BOOTSTRAP_REPORT.md`.
4. [ ] Open PR-002; ensure CI green.
5. [ ] **STOP.** Await CTO approval before B.2.

---

## B.2 — Cloud Infrastructure  (PR-002)

### Entry criteria (§0 +)
- [ ] B.1 approved by CTO; PR-001 merged; `main` green.
- [ ] Branch `feat/b2-cloud-infrastructure` from updated `main`.

### Allowed scope
- [ ] `apps/api`: Hono on Workers — health (`/health`,`/ready`,`/live`), `/version`, structured logger + correlation-id middleware. **No business routes.**
- [ ] `packages/config`: Zod env validation (fail-fast), sectioned config accessors.
- [ ] Secrets wiring (Cloudflare Worker secrets / Vault access ports) — no secret values.
- [ ] Cloudflare Queue binding **declared** (no business consumer).
- [ ] Wrangler config; consistency-tier policy (ADR-Z21) documented.

### FORBIDDEN
- [ ] No Supabase/DB/Auth/RLS yet. No providers. No AI. No business logic.

### Exit / Quality Gate
- [ ] CI green; lint/typecheck/test/build green.
- [ ] pnpm workspace fully functional; Husky active.
- [ ] `apps/api` boots locally; health/version endpoints respond; logs are structured with correlation id.
- [ ] Env validation fails fast on missing required var (test proves it).

### STOP protocol
1. [ ] Quality Gate. 2. [ ] Update Decision Log. 3. [ ] `B2_CLOUD_REPORT.md`. 4. [ ] PR-002 green. 5. [ ] **STOP.**

---

## B.3 — Supabase Foundation  (PR-003)

### Entry criteria (§0 +)
- [ ] B.2 approved; PR-002 merged; `main` green.

### Allowed scope
- [ ] Supabase project wiring (connection via transaction-mode pooler).
- [ ] `packages/database`: Drizzle config + Supabase client. **No migrations, no business tables.**
- [ ] Repository pattern (ports + base impl).
- [ ] **RLS harness** (ADR-Z19): dual-source tenancy helper, `zenno.set_tenant_context()` shape, `worker` role convention, `processed_messages` convention — mechanism scaffolding + tests only.
- [ ] Universal-column conventions (ADR-Z09) + envelope-encryption key-column conventions (ADR-Z14) + PII classification catalog convention (ADR-Z12) documented in code conventions.

### FORBIDDEN
- [ ] No business schemas/tables. No Auth screens. No providers. No AI.

### Exit / Quality Gate
- [ ] CI green (lint/typecheck/test/build).
- [ ] Drizzle connects to Supabase (health check).
- [ ] RLS test harness runs in CI (proves edge-JWT and worker-GUC isolation on a sample fixture table created and dropped by tests).
- [ ] `service_role` not used on any tenant path (verified).

### STOP protocol
1. [ ] Quality Gate. 2. [ ] Update Decision Log. 3. [ ] `B3_SUPABASE_REPORT.md`. 4. [ ] PR-003 green. 5. [ ] **STOP.**

---

## B.4 — Shared Packages  (PR-004)

### Entry criteria (§0 +)
- [ ] B.3 approved; PR-003 merged; `main` green.

### Allowed scope
- [ ] `packages/types` (pure types/enums).
- [ ] `packages/config` (finalized sectioned env + feature-flag client shape).
- [ ] `packages/security` (auth-verify port, RBAC evaluator, crypto/envelope ports).
- [ ] `packages/providers` (capability-family **interfaces** only — ConversionSink/AdInsightsSource/TagManager/PaymentProcessor/MessagingChannel/EmailSender/ObjectStore; no concrete providers) (ADR-Z16).
- [ ] `packages/utils` (pure helpers), `packages/shared` (canonical event contracts, Result/Either, error taxonomy), `packages/testing` (factories, harness).
- [ ] Tenant Locator indirection (interface + trivial single-cell impl) (ADR-Z13).

### FORBIDDEN
- [ ] No concrete provider implementations. No business contexts. No AI runtime logic.

### Exit / Quality Gate
- [ ] CI green.
- [ ] Layering DAG holds; compile-time boundaries enforced (forbidden imports fail to compile).
- [ ] Architecture-fitness test green (no cycles, no cross-context/domain leaks).

### STOP protocol
1. [ ] Quality Gate. 2. [ ] Update Decision Log. 3. [ ] `B4_PACKAGES_REPORT.md`. 4. [ ] PR-004 green. 5. [ ] **STOP.**

---

## B.5 — Frontend Foundation  (PR-005)

### Entry criteria (§0 +)
- [ ] B.4 approved; PR-004 merged; `main` green.

### Allowed scope
- [ ] `apps/web`: Next.js 15 + React 19, RSC-first shell (no product screens).
- [ ] Tailwind + shadcn/ui in `packages/ui`; design tokens; theme (light/dark).
- [ ] TanStack Query + RHF + Zod wiring (using `packages/shared` schemas).

### FORBIDDEN
- [ ] No business pages/flows. No auth screens. No data fetching from business APIs (none exist).

### Exit / Quality Gate
- [ ] CI green; `apps/web` builds and renders the shell in light/dark.
- [ ] `ui` imports nothing from `database`/`providers`/`security` (verified).

### STOP protocol
1. [ ] Quality Gate. 2. [ ] Update Decision Log. 3. [ ] `B5_FRONTEND_REPORT.md`. 4. [ ] PR-005 green. 5. [ ] **STOP.** After B.5, business modules begin only under their own authorized phases.

---

## Cross-phase invariants (true at every gate)
- [ ] No forbidden module for the current phase exists in the tree.
- [ ] No secret values committed anywhere.
- [ ] Every architecture-impacting decision has an ADR + Decision Log entry.
- [ ] All fitness tests (import rules, layer isolation, RLS where applicable) pass in CI.
- [ ] Liberty Tracker remains 100% untouched throughout.

---

### Status of this checklist
Binding project checklist under Baseline v1.0. It lives in the `zenno-enterprise` repo (`docs/`) once Phase B begins; until reconnection it is staged in the architecture knowledge base. **B.1 cannot start until §0 Universal Preconditions all pass — notably Workspace/Remote/Branch pointing at `zenno-enterprise`.**
