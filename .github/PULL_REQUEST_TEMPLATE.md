<!--
Zenno Enterprise — Mandatory PR template (governance rule, binding from PR-001).
Destination in repo: .github/PULL_REQUEST_TEMPLATE.md
Every PR MUST fill every section. A PR missing any section fails CTO review.
-->

## 1. Objective

<!-- What this PR delivers, in one or two sentences. -->

## 2. Allowed scope

<!-- Exactly what this PR is permitted to touch, per IMPLEMENTATION_CHECKLIST.md for the current micro-phase. -->

-

## 3. Forbidden scope (explicitly out)

<!-- What this PR must NOT contain (per the phase's Forbidden list). State it explicitly. -->

-

## 4. ADRs impacted

<!-- List ADR ids (Z-0xx) this PR implements or affects, or write "None". Any architecture-impacting change REQUIRES an ADR. -->

- None

## 5. Quality Gate result

- [ ] `pnpm lint` — green
- [ ] `pnpm typecheck` — green
- [ ] `pnpm test` — green
- [ ] `pnpm build` — green
- [ ] CI (GitHub Actions) — green
- [ ] Architecture fitness tests (import rules · layer isolation · RLS where applicable) — green

## 6. Baseline v1.0 compatibility

<!-- Confirm this PR conforms to ZENNO_ENTERPRISE_BASELINE_v1.0.md. Note any boundary/layer implications. -->

- [ ] Conforms to Baseline v1.0 (no boundary breaks, layering DAG respected)

## 7. Decision Log update

<!-- If any architecture-impacting decision was made, it is recorded in ARCHITECTURE_DECISION_LOG.md with a new ADR id. -->

- [ ] `ARCHITECTURE_DECISION_LOG.md` updated (or "N/A — no architecture decision in this PR")

---

### Governance checklist (all must hold)

- [ ] Only the current micro-phase's allowed scope is present.
- [ ] No forbidden module for this phase exists in the tree.
- [ ] No secret values committed (only `.env.example` names).
- [ ] Liberty Tracker untouched.
- [ ] Phase report (`Bx_*_REPORT.md`) included when applicable.
