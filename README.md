# Zenno Enterprise

> The autonomous growth platform — an AI-native, multi-tenant enterprise system that **observes** a business's marketing/sales/revenue signals, **reasons** over them with AI, and **acts** through governed automation.

**Status:** Architecture Program ✅ closed · Engineering Program v1.0 🟢 starting · Current phase: **PR-001 Documentation Import** (this PR).

This repository is governed. Read [`docs/architecture/`](docs/architecture/) before writing any code. The [Architecture Baseline v1.0](docs/architecture/ZENNO_ENTERPRISE_BASELINE_v1.0.md) is the single source of truth.

---

## 1. Project Vision

**Mission.** Give every business a single, trustworthy operating system for growth: observe every signal, reason over it with AI, act through governed automation — so operators decide with evidence, not guesswork.

**Vision.** A _Brain_ builds understanding, an _Executive Engine_ turns it into evidence-backed recommendations, and a _Copilot_ lets humans question and authorize decisions — edge-first, secure-by-design, observable end-to-end.

**Product principles:** Evidence over opinion · Human-in-command · One source of truth per fact · Safe by default · Progressive disclosure.
**AI-first:** AI is the reasoning substrate, **never on a critical write path** — always asynchronous, provider-agnostic, flag-gated, privacy-governed, producing append-only artifacts.

Full detail: [Baseline Part I](docs/architecture/ZENNO_ENTERPRISE_BASELINE_v1.0.md).

## 2. Architecture

Zenno is a **modular monolith with logical bounded contexts**, edge-native and stateless, on Cloudflare + Supabase.

**Official stack:** Next.js 15 · React 19 · TypeScript · Hono · Cloudflare Workers · Supabase (Postgres + Auth + RLS + Storage + Realtime + Vault) · Drizzle ORM · pnpm monorepo · Tailwind · shadcn/ui · TanStack Query · Zod · Vitest · Playwright · GitHub Actions.

**Principles:** Clean Architecture · Domain-Driven Design · Event-Driven · Multi-tenant by design · Zero Trust · Observability First · Feature Flags · AI Native · Security by Design · Statelessness.

```mermaid
graph TB
    subgraph Edge["Cloudflare Edge (stateless)"]
        WEB["apps/web — Next.js 15"]
        API["apps/api — Hono Worker"]
        WRK["apps/workers — consumers · cron · AI runtime"]
        Q[["Queues"]]; DO["Durable Objects"]; KV["KV (tolerant reads)"]; WF["Workflows"]
    end
    subgraph Cell["Supabase (per cell/region)"]
        PG[("Postgres · RLS · replicas")]; AUTH["Auth"]; STG["Storage"]; RT["Realtime"]; VLT["Vault"]
    end
    LOC["Tenant Locator (org→cell,region)"]
    WEB -->|JWT| API --> LOC
    API --> AUTH & PG & DO & KV
    API -->|outbox→publish| Q --> WRK --> WF
    WRK -->|Privacy Gate| AI["OpenAI · Anthropic · Google"]
    WRK -->|governed actions| EXT["Google · Meta · TikTok · LinkedIn · Microsoft · WhatsApp · Stripe · Mercado Pago · Email"]
    WEB --> RT
```

Deeper: [Constitution](docs/architecture/ZENNO_ENTERPRISE_ARCHITECTURE.md) · [Architecture Map](docs/architecture/ARCHITECTURE_MAP.md) · [RC1 Amendments](docs/architecture/ARCHITECTURE_RC1_AMENDMENTS.md).

## 3. Folder Structure

```
zenno-enterprise/
├── apps/
│   ├── web/        # Next.js 15 frontend            (created in B.5)
│   ├── api/        # Hono on Cloudflare Workers      (created in B.2)
│   └── workers/    # Queue consumers · cron · AI     (created in B.2+)
├── packages/
│   ├── shared/     # canonical events, Zod contracts
│   ├── providers/  # capability-typed provider ports
│   ├── security/   # auth verify, RBAC, crypto ports
│   ├── database/   # Drizzle + Supabase, repositories (created in B.3)
│   ├── ui/         # shadcn/ui design system
│   ├── types/      # pure shared types
│   ├── config/     # Zod-validated env, flags
│   ├── utils/      # pure helpers
│   └── testing/    # Vitest/Playwright harness, RLS tests
├── docs/
│   └── architecture/   # ← the frozen Baseline + governance (THIS PR)
├── scripts/
└── .github/            # workflows + PULL_REQUEST_TEMPLATE.md
```

> `apps/*` and `packages/*` are created incrementally in phases B.1→B.5. This PR (PR-001) imports documentation only — **no application code**.

## 4. Development Workflow

1. Pick the current micro-phase from the [Implementation Checklist](docs/architecture/IMPLEMENTATION_CHECKLIST.md).
2. Run the **§0 pre-flight** (correct repo/branch, docs present, checklist green).
3. Create the phase branch (e.g. `feat/b1-repository-bootstrap`).
4. Implement **only** that phase's allowed scope; respect the forbidden list.
5. Run the **Quality Gate**: `pnpm lint · pnpm typecheck · pnpm test · pnpm build`.
6. Fill the [PR template](.github/PULL_REQUEST_TEMPLATE.md); update the [Decision Log](docs/architecture/ARCHITECTURE_DECISION_LOG.md) if any architecture decision was made.
7. Open the PR → CTO review → merge → **STOP** → next phase.

## 5. Engineering Rules

- **Every line of code must earn its existence** (ADR Z-026): what problem it solves · which Baseline doc justifies it · is there a simpler way · does it add/remove complexity · would anyone miss it in 2 years.
- **Build Less. Build Better.** Default to improving the existing over adding new.
- **Optimize for the next engineer, not the current one** (ADR Z-027): clarity and consistency over clever-but-opaque.
- **Definition of Done:** works · conforms to Baseline · passes Quality Gate · documented when needed · no unnecessary tech debt · understandable without verbal explanation.
- **North Star:** predictable architecture · low accidental complexity · high observability · security by default · sustainable evolution.

## 6. PR Flow (official, immutable)

```
PR-001 Documentation Import → CTO Review
PR-002 Repository Bootstrap (B.1) → CTO Review
PR-003 Cloud Infrastructure (B.2) → CTO Review
PR-004 Supabase Foundation (B.3) → CTO Review
PR-005 Shared Packages (B.4) → CTO Review
PR-006 Frontend Foundation (B.5) → CTO Review
→ Business Modules (each in its own authorized phase)
```

One PR per micro-phase. No step advances without approval of the previous one. Every PR must satisfy the mandatory [PR template](.github/PULL_REQUEST_TEMPLATE.md) sections and a green Quality Gate.

## 7. Architecture Governance

Binding governance set (Architecture Freeze v2.0 — ADR Z-023):

- [ZENNO_ENTERPRISE_BASELINE_v1.0.md](docs/architecture/ZENNO_ENTERPRISE_BASELINE_v1.0.md) — single source of truth
- [ARCHITECTURE_DECISION_LOG.md](docs/architecture/ARCHITECTURE_DECISION_LOG.md) — Z-001 → Z-027
- [IMPLEMENTATION_CHECKLIST.md](docs/architecture/IMPLEMENTATION_CHECKLIST.md) — per-phase gates
- [.github/PULL_REQUEST_TEMPLATE.md](.github/PULL_REQUEST_TEMPLATE.md) — mandatory PR body

Rules: **ADRs are immutable** (Z-024) — a changed decision creates a new ADR referencing the old. **AI Collaboration Policy** (Z-025) — no AI invents architecture; changes go through **RFC → impact review → approved ADR → Baseline update → implementation**. **Architecture is an asset, not an obstacle** — if code seems to require breaking the Baseline, open an RFC instead of working around it.

## 8. How to Contribute

Read [CONTRIBUTING.md](CONTRIBUTING.md). In short: work on a phase branch, stay inside the current phase's allowed scope, keep the Quality Gate green, fill the PR template, update the Decision Log for architectural changes, and never break a boundary defined in the Baseline. Code ownership: [.github/CODEOWNERS](.github/CODEOWNERS).

## 9. How to Start Future Phases

The next phase after this documentation import is **PR-002 — Repository Bootstrap (B.1)**: pnpm workspace, TypeScript, ESLint, Prettier, Husky, lint-staged, GitHub Actions, Vitest, Playwright, Tailwind base, `apps/`+`packages/` skeleton, `.env.example`. See the [Implementation Checklist §B.1](docs/architecture/IMPLEMENTATION_CHECKLIST.md) for the exact allowed scope, forbidden list, and exit Quality Gate. Do not start it until PR-001 is approved.

---

© LibertyTechnology. All rights reserved. See [LICENSE](LICENSE). Lineage note: Zenno reuses architectural **knowledge** from the Liberty Tracker project (historical reference only) — **no Liberty Tracker code** is used.
