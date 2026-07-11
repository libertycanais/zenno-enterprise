# Contributing to Zenno Enterprise

Zenno is a **governed** project. Contributions — human or AI — must conform to the frozen architecture and process. Read this fully before opening a PR.

## Golden rules

1. **The Baseline is law.** [`docs/architecture/ZENNO_ENTERPRISE_BASELINE_v1.0.md`](docs/architecture/ZENNO_ENTERPRISE_BASELINE_v1.0.md) is the single source of truth. Do not deviate.
2. **No feature enters without an ADR** when it impacts architecture.
3. **No module breaks the boundaries** defined in the Baseline (compile-time + CI enforced once B.1 lands).
4. **No code is accepted without a green Quality Gate** (`pnpm lint · typecheck · test · build`) and passing architecture-fitness tests.
5. **Every relevant change updates** [`docs/architecture/ARCHITECTURE_DECISION_LOG.md`](docs/architecture/ARCHITECTURE_DECISION_LOG.md).

## Phase discipline

Work proceeds in gated micro-phases (see [`IMPLEMENTATION_CHECKLIST.md`](docs/architecture/IMPLEMENTATION_CHECKLIST.md)): PR-001 Docs → PR-002 B.1 → … → PR-006 B.5 → business modules. Each PR:

- runs the **§0 pre-flight** (correct repo/branch, docs present) before any file is written;
- stays strictly inside its phase's **allowed scope**; respects the **forbidden** list;
- ends in a mandatory **STOP** for review. No step advances without approval of the previous one.

## Branching & PRs

- One PR per micro-phase, on a dedicated branch (`feat/bN-*` or `chore/*`), never committing straight to `main`.
- Fill **every** section of [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md): Objective · Allowed scope · Forbidden scope · ADRs impacted · Quality Gate result · Baseline compatibility · Decision Log update.
- Include the phase report (`BX_*_REPORT.md`) when applicable.

## Engineering philosophy

- **Every line of code must earn its existence** (Z-026).
- **Build Less. Build Better.** — prefer improving the existing over adding new.
- **Optimize for the next engineer, not the current one** (Z-027) — clarity over cleverness.
- **Definition of Done:** works · conforms to Baseline · passes Quality Gate · documented when needed · no unnecessary tech debt · understandable without verbal explanation.

## Changing the architecture

Architecture is an asset, not an obstacle. If an implementation seems to require breaking the Baseline, **do not work around it**. Open an RFC → impact review → approved ADR → Baseline update → only then implement (AI Collaboration Policy, Z-025). ADRs are immutable (Z-024): supersede, never edit.

## For AI contributors

Any AI agent must obey the Baseline, Decision Log, ADRs, PR template, and Implementation Checklist, and must **never invent new architecture** during implementation. When in doubt, stop at the nearest gate and request review.
