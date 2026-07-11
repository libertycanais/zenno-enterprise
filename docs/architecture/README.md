# Zenno Enterprise — Architecture Documentation Index

> This folder is the **frozen architectural baseline** of Zenno Enterprise (Architecture Freeze v2.0, ADR Z-023). It is governance, not a draft. It evolves only via the formal process: **RFC → impact review → approved ADR → Baseline update → implementation**.

## Read in this order

| # | Document | What it is |
|---|---|---|
| 1 | [ZENNO_ENTERPRISE_BASELINE_v1.0.md](ZENNO_ENTERPRISE_BASELINE_v1.0.md) | **START HERE.** The single source of truth — consolidates everything below into one coherent constitution (Readiness 9.4/10). |
| 2 | [ARCHITECTURE_DECISION_LOG.md](ARCHITECTURE_DECISION_LOG.md) | Chronological, append-only decision log (Z-001 → Z-027). The "why" behind every decision. |
| 3 | [IMPLEMENTATION_CHECKLIST.md](IMPLEMENTATION_CHECKLIST.md) | Mandatory pre-flight and exit gates for every micro-phase (B.1→B.5) + PR flow. |
| 4 | [ZENNO_ENTERPRISE_ARCHITECTURE.md](ZENNO_ENTERPRISE_ARCHITECTURE.md) | The original Architecture Constitution v1.0 (20 sections + ADRs Z01–Z10). |
| 5 | [ARCHITECTURE_REVIEW_RC1.md](ARCHITECTURE_REVIEW_RC1.md) | Independent adversarial review (verdict: Approved with Recommendations, 7.4→ pre-amendment). |
| 6 | [ARCHITECTURE_RC1_AMENDMENTS.md](ARCHITECTURE_RC1_AMENDMENTS.md) | Amendments resolving all RC1 blockers + P1s (raises readiness to 9.4/10; ADRs Z11–Z22). |

## Knowledge base (Liberty Tracker — historical reference only, no code reused)

| Document | What it is |
|---|---|
| [LESSONS_LEARNED_FROM_LIBERTY_TRACKER.md](LESSONS_LEARNED_FROM_LIBERTY_TRACKER.md) | Distilled patterns kept/rejected + full stack-translation table. |
| [ARCHITECTURE_MAP.md](ARCHITECTURE_MAP.md) | Visual map of the Liberty architecture → Zenno destinations (Mermaid). |
| [ADRS_FROM_LIBERTY_TRACKER.md](ADRS_FROM_LIBERTY_TRACKER.md) | 15 decisions extracted from Liberty (adopt/adapt/reject for Zenno). |
| [MIGRATION_GUIDE.md](MIGRATION_GUIDE.md) | Concept-to-concept mapping + reconstruction order. |

## Related governance (outside this folder)
- [`/.github/PULL_REQUEST_TEMPLATE.md`](../../.github/PULL_REQUEST_TEMPLATE.md) — mandatory PR body (7 sections).
- [`/README.md`](../../README.md) — project entry point.
- [`/PROJECT_MANIFEST.md`](../../PROJECT_MANIFEST.md) — project identity card.

## Standing directives (from the Decision Log)
- **Z-023** Architecture Freeze v2.0 · **Z-024** ADR Immutability · **Z-025** AI Collaboration Policy · **Z-026** "Every line of code must earn its existence" / Build Less Build Better · **Z-027** Optimize for the next engineer.
