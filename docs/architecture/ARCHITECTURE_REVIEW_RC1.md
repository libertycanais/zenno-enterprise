# ARCHITECTURE_REVIEW_RC1 — Independent Principal Architect Review

> **Mandate:** Adversarial validation of `ZENNO_ENTERPRISE_ARCHITECTURE.md` (the Constitution) before Phase B. This review **does not defend** prior decisions and **does not change** the architecture. It challenges every major decision, quantifies risk, and issues a verdict.
> **Constraints honored:** no code, no scaffold, no repository changes, Liberty Tracker untouched. Read-only.
> **Reviewer stance:** skeptical outsider. Where the Constitution is strong, I say so briefly; where it is weak or hand-wavy, I press hard. The value of this document is in its objections, not its praise.

## How to read this
Findings are tagged **[BLOCKER] / [MAJOR] / [MINOR] / [OK]**. Every actionable finding is carried into §Recommendations with **Impact · Priority · Risk · Effort · ROI**. Scores (§12) are deliberately not inflated.

---

## 1. Consistency

**[MAJOR] The "20 modules" list is heterogeneous and partly padded.** §3 mixes three different kinds of thing under one taxonomy:
- True bounded contexts (Identity, Billing, CRM, Pipeline, Marketing, Automation).
- Cross-cutting technical capabilities (Security, Observability, Feature Flags, AI Runtime, Task Engine, Notification Center).
- A presentation/read composition (#19 "Executive Intelligence surfaces").

Modeling cross-cutting concerns as peer "bounded contexts" invites fan-in/fan-out coupling: Observability "reads all," Notification Center "consumes all," Feature Flags "serves all." These are **platform services**, not domains, and should be labeled as such. Calling everything a bounded context weakens the DDD claim.

**[MAJOR] #19 duplicates #12.** "Executive Intelligence surfaces" (#19) is explicitly "composition of §12 read models." That is not a module; it is the read side of the Executive Engine. Its presence exists mainly to reach the round number 20. **Contradiction:** §3 says "exactly one context owns each fact," yet #19 owns nothing and overlaps #12. Remove it or fold it in.

**[MAJOR] AI Runtime has a split identity.** It is simultaneously described as a bounded context (#20, "owns prompt registry, reasoning runs") and as shared infrastructure ("the only place that calls LLM providers," §9). Pick one: it is a **platform capability** consumed by Brain/Executive/Copilot/Experts, not a domain peer. As written, ownership of "reasoning" is ambiguous between Brain (#8, owns context/memory) and AI Runtime (#20, owns runs) and Executive Engine (#9, owns recommendations). Three contexts claim slices of "the AI does something" — a classic responsibility smear.

**[MAJOR] Task Engine vs Automation vs Cloudflare Queues — overlapping ownership of async.** #12 Task Engine "owns queue state, retries, DLQ, replay." But ADR-Z05 delegates retries/DLQ to **Cloudflare Queues natively**. So who owns DLQ semantics — the cloud primitive or the context? And #11 Automation "owns workflows/runs" while #12 owns "jobs/runs." Two contexts both own "runs." This will produce duplicated state machines.

**[MINOR] Storage ownership is split.** §10 lists both Supabase Storage and R2 (§17) as object stores with no rule for which is authoritative for what. Ambiguous ownership of blobs.

**[OK]** Event envelope, tenancy columns, and naming conventions are internally consistent and well-specified.

**Verdict for §1:** the *domain* boundaries are sound; the *taxonomy* is inconsistent and slightly inflated. Cheap to fix on paper now, expensive to untangle after code.

---

## 2. DDD Validation

**[MAJOR] "Bounded contexts" that share a single database are a modular monolith, not autonomous contexts.** §4 places all context domains inside `apps/api`/`apps/workers`, all backed by one Supabase instance (schema-per-context). That is a legitimate and pragmatic choice — but the Constitution should **name it honestly as a modular monolith with logical contexts**, because the DDD guarantees it implies (independent deployability, independent persistence, autonomous teams) are *not* provided. Isolation is enforced only by lint (§19), which is advisory, not architectural.

**[MAJOR] Cross-context synchronous reads are under-designed.** §3 says integration is "event-driven by default; synchronous reads only through anti-corruption read models," but the read-model mechanism is never concretely specified. Concrete pain: **Copilot must show the latest Executive recommendation now**, not eventually. If that read is event-driven/eventually-consistent, the UX shows stale proposals; if it is a direct cross-context read, it violates the boundary. The Constitution needs an explicit pattern (published read models materialized in the reader's schema, with defined freshness SLA).

**[MAJOR] No saga / process-manager story.** Multi-context workflows (e.g., "deal won → offline conversion upload → notify → update forecast") span CRM, Provider, Notification, Executive. With eventual consistency and at-least-once delivery, you need explicit sagas/compensation. The Constitution mentions the outbox but not distributed-transaction choreography or failure compensation.

**[MINOR] Aggregate sizing risks.** `Recommendation` (with `DecisionTrace` + `Evidence` children) and `Conversation` (with split state between a Durable Object and Postgres) are candidate large/split aggregates. The DO↔PG consistency model for Conversation is asserted but not specified — that is a real split-brain surface.

**[OK]** Value objects, ubiquitous language per context, ACL at Provider/AI boundaries, and past-tense versioned events are textbook-correct.

---

## 3. Clean Architecture

**[MAJOR] Enforcement is lint-only, therefore optional in practice.** §19's "forbidden imports" rely on ESLint/dependency-cruiser. These are bypassable (`eslint-disable`, misconfig, new devs). With 20 context modules in 2 deployables, the probability of an accidental cross-context or domain→infrastructure import over 3 years is high. Recommend: (a) TS project-reference graph that makes forbidden imports **fail to compile**, not just fail lint; (b) a CI architecture-fitness test that is non-skippable.

**[MAJOR] The shared kernel is a hidden coupling point.** `Money`, `Result/Either`, canonical events, and cross-context VOs live in `packages/shared`/`types`. Every context depends on it, so a change there ripples everywhere. This is acceptable but must be **governed as a shared kernel** (strict change control, versioning). The Constitution treats it as neutral plumbing; it is not.

**[MINOR] "Domain never imports `fetch`/Drizzle/Supabase" is stated but not mechanically guaranteed.** Same root cause as above — needs compile-time teeth.

**[OK]** Ports-and-adapters, inward dependency rule, and repository abstraction are correct and directly fix Liberty's LT-09 coupling.

**Potential circular dependencies:** low at package level (layering is a DAG), but **medium at context-module level** inside `apps/api` because contexts co-reside; only discipline prevents `crm → pipeline → crm`.

---

## 4. Scalability

Assessed against the org-count ladder. The dominant shared resource is **one Supabase Postgres**.

| Scale | Verdict | Dominant bottleneck |
|---|---|---|
| **10 orgs** | ✅ Trivial | None |
| **100 orgs** | ✅ Comfortable | None material |
| **1,000 orgs** | 🟡 Fine with care | RLS planner overhead; connection pooling limits; realtime subscription count |
| **10,000 orgs** | 🟠 Strained | Single Postgres write/IO ceiling; append-only tables (touchpoints, memory, embeddings) growth; outbox relay throughput; AI cost |
| **100,000 orgs** | 🔴 Requires re-architecture | No tenant-sharding path; single-region data model; pgvector competing with OLTP; Auth MAU cost; realtime fan-out |

**[BLOCKER for 100k, MAJOR overall] No horizontal-sharding path for tenancy.** The Constitution scales compute infinitely (Workers) but pins all state to one logical Postgres. RLS makes per-tenant sharding *harder later* because policies assume one DB. There is no plan for tenant→shard routing, per-region databases, or a "cell" architecture. At 10k+ orgs this is the wall. **This must at least be designed-for now** (tenant-locator indirection) even if not built.

**[MAJOR] Outbox relay is a single logical throughput point.** One relay draining an `outbox` table to Queues will itself bottleneck at high event rates and add write amplification. Needs partitioning/sharding of the outbox and parallel relays — unspecified.

**[MAJOR] AI cost scales with event volume, not just infra.** At 10k+ orgs, per-event reasoning is a linear **financial** bottleneck with no per-tenant budget enforcement tied to Billing. Cost, not CPU, is the limiter.

**[MINOR] Analytics materialization** at 100k orgs (read-model rebuilds) needs incremental/streaming materialization, not periodic full rebuilds.

---

## 5. Cloudflare Workers Review

**[OK] Cold starts:** V8 isolates ≈ negligible cold start. The stateless-first choice is correct and low-risk here.

**[MAJOR] Subrequest limits will bite provider fan-out.** A single event that fans out to many external providers (Meta + Google + TikTok + LinkedIn + MS + GA4 + webhook + email…) can exceed the per-invocation subrequest cap. The "1 job per active credential" pattern (inherited conceptually from Liberty) must be **one queue message per provider delivery**, executed in separate consumer invocations — the Constitution implies this but never states the subrequest constraint that *forces* it.

**[MAJOR] CPU/duration limits vs long AI reasoning.** Even async in `apps/workers`, a single Worker invocation has bounded CPU/wall time. Multi-step reasoning, large-context assembly, or long provider syncs can exceed it. The Constitution's hand-built "Workflow Engine" (§14) will re-implement durable, resumable execution — **Cloudflare Workflows** (durable execution primitive) is the native answer and is not referenced. Reinventing durable orchestration is a real debt.

**[MAJOR] KV is eventually consistent (up to ~60s global propagation).** §17 uses KV for flags **and resolved entitlements**. Gating security-sensitive capability on eventually-consistent KV means an **entitlement revocation or flag kill-switch can lag by up to a minute** — unacceptable for a hard kill-switch or a billing downgrade. Entitlement checks that must be immediate should read Postgres/DO, not KV.

**[MINOR] 128 MB isolate memory** bounds AI context assembly and large batch handling; must be an explicit budget in the context engine.

**[OK]** Durable Objects for per-tenant rate limits/counters/conversation state is the right primitive. Queues as the async substrate is correct. R2 for large objects is fine — but resolve the Storage-vs-R2 ownership (§1).

**What should remain stateless:** all of `apps/api` HTTP handling, all reasoning execution, all provider delivery. State belongs only in Postgres (system of record), DO (consistent per-key coordination), KV (hot eventually-consistent reads), Queues (in-flight work). This is correctly stated; the risk is KV misuse for consistency-sensitive reads.

---

## 6. Supabase Review

**[MAJOR] RLS performance and correctness burden is underestimated.** RLS on every tenant table, across 11+ schemas, with `auth.jwt()`-derived predicates, is powerful but: (a) poorly written policies (subqueries per row) degrade badly; (b) policy correctness is now a security-critical test surface with no specified test strategy; (c) `SECURITY DEFINER` helper functions and indexed tenancy columns are mandatory, not optional. The Constitution asserts RLS as the guarantee but gives no RLS **testing/verification** plan.

**[BLOCKER] Queue consumers and RLS are in direct tension — the biggest hole in the design.** Background consumers in `apps/workers` process **multi-tenant** queues. To write per tenant they must either (a) use the Supabase `service_role` key, which **bypasses RLS entirely**, or (b) assume the correct tenant's JWT/claims per message. If (a) is used naively, then RLS — declared the *primary* isolation mechanism (ADR-Z04) — is bypassed on exactly the code path that does most of the data processing. The Constitution says "consumers re-establish TenantContext" but never states the concrete mechanism (per-message `set_config('request.jwt.claims', …)` inside a transaction, or minting a scoped token). Without a specified, tested pattern, tenant isolation has a driveway straight through it. **Must be resolved before Phase B.**

**[MAJOR] Connection pooling constraints.** Workers must use the Supabase transaction-mode pooler (Supavisor). Transaction mode disables session-level features (some prepared-statement patterns, `SET` that must co-locate in the same tx, advisory locks across statements). This constrains Drizzle usage and the RLS `set_config` approach above. Not acknowledged.

**[MAJOR] Realtime fan-out** at thousands of orgs with RLS-filtered subscriptions has connection/scaling ceilings and cost. The Constitution leans on Realtime for UX without a subscription-budget or fallback-to-polling plan.

**[MINOR] pgvector co-located with OLTP.** Brain embeddings in the same Postgres compete for memory/IO with transactional load; at scale, vectors likely need a dedicated store or instance.

**[MINOR] Auth cost/limits.** Supabase Auth is MAU-priced and rate-limited; at 100k orgs this is a cost/throughput line item to plan.

---

## 7. Security Review

**[BLOCKER] Worker RLS-bypass** — see §6. This is the top security finding.

**[MAJOR] Encryption key rotation is unspecified.** §8 encrypts PII with a Vault key but gives no **envelope-encryption / key-versioning** scheme. Rotating a single global key would require re-encrypting all PII. Need per-record data keys wrapped by a rotating master (KMS envelope) and a `key_version` column.

**[MAJOR] Webhook replay protection is asserted but not specified.** The CTO explicitly requires it; §10 only says "signature-verified." Missing: timestamp-window validation, nonce/delivery-id idempotency store, and rejection of stale/duplicate deliveries. Signature ≠ replay protection.

**[MAJOR] Provider OAuth token lifecycle is a gap.** Google/Meta OAuth refresh tokens, their encryption at rest, rotation, revocation handling, and re-consent flows are not designed. This bit Liberty (Google Ads MCC creds as global env) and will bite Zenno if left to implementation.

**[MINOR] Re-displayable API key is a debatable inheritance.** Keeping a **reversible** (encrypted) copy of the API key to re-display it (Liberty's LT-08 product decision) widens the blast radius of a DB/Vault compromise versus show-once. An independent reviewer would push for show-once + rotate, and drop the reversible copy unless the product truly requires re-display.

**[MINOR] Audit hash-chaining needs a serialization point.** A tamper-evident chain requires ordered appends; in a distributed writer model this implies a per-tenant sequence (DO) or accepting per-partition chains. Not specified.

**[OK]** Zero Trust intent, dual auth paths, TLS, security headers, per-tenant + per-IP rate limits via DO, RLS as isolation, secrets in Vault — all correct and a clear upgrade over Liberty.

---

## 8. AI Runtime Review

**[BLOCKER] PII governance to external LLMs is absent.** Sending tenant PII (CRM contacts, conversations) to OpenAI/Anthropic/Google raises **data-processing-agreement, residency, and compliance** obligations (GDPR/LGPD). The Constitution has no **PII minimization/redaction-before-send**, no per-tenant AI data-sharing consent, and no residency routing for AI. For an "AI-native" platform handling customer PII, this is a launch-blocking compliance gap, not a nicety.

**[MAJOR] No per-tenant AI cost governance.** "Token/cost budgets" are mentioned generically but not tied to Billing entitlements or enforced per tenant. Runaway cost is the most likely AI production incident.

**[MAJOR] Unbounded memory growth.** Append-only `MemoryEntry` + embeddings grow forever. No eviction/summarization/decay policy → rising cost and *degrading* retrieval quality (irony: Liberty's exact "unbounded `sentIds`" lesson, re-committed). Need memory lifecycle (summarize, tier, expire).

**[MAJOR] Hallucination mitigation is thin.** Decision Trace/Evidence give provenance (good) and structured-output validation checks *shape* — but nothing checks *grounding/faithfulness*. No eval harness, no groundedness scoring, no citation-to-evidence verification, no red-team/guardrail layer. Confidence + human gate (Copilot) is the only real backstop; that under-uses the Evidence Engine.

**[MINOR] Cross-provider failover can silently degrade quality.** Same schema ≠ same semantic quality; a failover from a strong model to a weaker one may change recommendation quality invisibly. Need quality-tier awareness in the router and surfacing of degraded runs.

**[OK]** Provider abstraction, versioned prompt registry, model routing, async-off-critical-path, append-only outputs, timeouts/retries/breaker — a strong, correct skeleton.

---

## 9. Provider Layer Review

**[MAJOR] The single provider port is over-generalized.** Forcing Stripe (billing), Google Ads (marketing delivery + OAuth), and WhatsApp (bidirectional messaging) behind one `authorize/sync/deliver/verify/health` port is a leaky abstraction. Their capability shapes barely overlap; the port will either become a lowest-common-denominator that leaks provider-specific methods, or a fat interface most providers implement partially. **Recommend capability-typed provider families** (e.g., `ConversionSink`, `AdInsightsSource`, `PaymentProcessor`, `MessagingChannel`, `EmailSender`), each with its own port, sharing only lifecycle (connect/verify/health). "New provider without touching existing code" holds **within a family**, not across all providers behind one interface.

**[MAJOR] Connection lifecycle varies too much for one model.** OAuth (Google/Meta) vs API-key vs signed-webhook providers have different connect/refresh/revoke flows. One `authorize/connect` won't fit; the abstraction must encode auth-type variance.

**[MINOR] Per-provider quota/rate management** (each ad account has its own external limits) is not modeled beyond a generic circuit breaker; needs per-connection token buckets.

**[OK]** Provider Layer as the sole ACL to the outside world, idempotent store-first delivery, receipts, and inbound-webhook-to-canonical-event translation are correct and directly reuse Liberty's best pattern.

**Can new providers be added without changing existing code?** *Within a capability family, yes.* *Across the current single-port design, no — adding a fundamentally different provider type will force the shared port to change.* This is the finding to fix before the port is written.

---

## 10. Future Evolution

**2 years:**
- Single-Postgres write ceiling and RLS overhead become visible; the provider mega-port needs splitting; KV-for-entitlements lag causes an incident; outbox relay needs partitioning; AI cost control becomes urgent.

**5 years:**
- **Data residency / multi-region** demand (EU/BR customers) collides with single-region Supabase; the tenancy model has no cell/region routing. Vendor lock-in (Cloudflare + Supabase) limits negotiating leverage and portability. Event-schema versioning governance debt accumulates across dozens of event types.

**10 years:**
- LLM landscape shift (on-device, new modalities, regulation) stresses the AI abstraction — survivable if the abstraction stays capability-based, brittle if it ossifies around today's chat/completion shape. Knowledge-graph/memory model chosen now may not fit future reasoning paradigms. The append-only-everything policy creates a decade of data to migrate/tier.

**How Zenno should evolve:** introduce a **tenant-locator indirection** now (so sharding/cells are possible later without app rewrites); keep provider and AI abstractions **capability-typed**; make event schemas **governed and versioned from day one**; design **region routing** into the tenant model even if single-region at launch; treat **cost** as a first-class scalable resource alongside CPU/IO.

---

## 11. Technical Debt Forecast

| Risk tier | Predicted debt | How to avoid (design-time, cheap now) |
|---|---|---|
| **Low** | Module-taxonomy drift; glossary/naming inconsistency; lint-boundary bypasses | Fix §3 taxonomy now; compile-time boundary enforcement |
| **Low** | Storage-vs-R2 ownership ambiguity | State authoritative store per blob type |
| **Medium** | RLS policy sprawl + weak policy tests | Mandate RLS test suite + `SECURITY DEFINER` helpers + indexed tenancy from first migration |
| **Medium** | KV eventual consistency used for entitlements/kill-switch | Route immediate-consistency checks to PG/DO; KV only for tolerant reads |
| **Medium** | Outbox relay throughput; realtime fan-out | Partition outbox; realtime subscription budget + polling fallback |
| **Medium** | Provider mega-port leakage | Capability-typed provider families before writing the port |
| **Medium** | AI memory unbounded growth; failover quality drift | Memory lifecycle policy; quality-tier-aware router |
| **High** | **Worker `service_role` RLS bypass** (tenant isolation hole) | Specify + test per-message tenant-context injection before Phase B |
| **High** | **Single-Postgres tenancy scaling wall** (no shard/cell path) | Tenant-locator indirection + cell design on paper now |
| **High** | **AI PII/compliance exposure to external LLMs** | PII redaction/minimization + residency routing + per-tenant AI consent |
| **High** | **AI cost runaway** | Per-tenant token budgets tied to Billing entitlements |
| **High** | Encryption key rotation impossible without mass re-encrypt | Envelope encryption + `key_version` from first schema |

---

## 12. Final Score

Scored 0–10, honestly, against enterprise expectations (not against Liberty).

| Subsystem | Score | One-line justification |
|---|---|---|
| **Architecture (structure/DDD/Clean)** | 8.0 | Strong bones; taxonomy inconsistencies, modular-monolith honesty, saga gap |
| **Security** | 6.5 | Great intent; **Worker RLS-bypass**, key rotation, webhook replay, OAuth lifecycle unresolved |
| **Scalability** | 6.5 | Compute scales; **single-Postgres, no shard path**, KV consistency, outbox relay |
| **Maintainability** | 8.0 | Clean layering + ports; shared-kernel governance and compile-time enforcement needed |
| **Developer Experience** | 7.5 | Good tooling/monorepo; RLS + pooler + boundary discipline add friction |
| **Observability** | 8.5 | Observability-first, external sink, tracing/correlation — best-scoring area |
| **Performance** | 7.0 | Edge + async solid; RLS overhead, subrequest limits, KV/pooler constraints |
| **AI Architecture** | 7.0 | Excellent skeleton; **PII governance, cost control, memory lifecycle, groundedness** missing |
| **Cloud Architecture** | 7.5 | Great CF/Supabase fit; ignores Workflows, subrequest/KV limits, region/lock-in |
| **Overall** | **7.4** | A buildable, above-average enterprise architecture with a small set of concentrated, fixable holes |

---

## Final Verdict

# ✅ APPROVED WITH RECOMMENDATIONS

The Constitution is architecturally sound, internally coherent enough to build from, and a decisive, well-reasoned upgrade over the Liberty Tracker lineage. It is **not** approved unconditionally: three findings are **[BLOCKER]** class and must be resolved **on paper** (not deferred to implementation) before Phase B, because each is far cheaper to fix now and each undermines a headline guarantee of the platform if left unspecified:

1. **Queue-consumer RLS-bypass** (tenant isolation) — §6/§7.
2. **AI PII governance / compliance to external LLMs** — §8.
3. **Scalability: no tenant-shard/cell path + KV-for-entitlements consistency** — §4/§5.

The remaining **[MAJOR]** items are recommendations that can be scheduled but should be acknowledged in the Constitution via amending ADRs.

### Recommendations register (Impact · Priority · Risk-if-ignored · Effort · ROI)

| # | Recommendation | Impact | Priority | Risk if ignored | Effort | ROI |
|---|---|---|---|---|---|---|
| R1 | Specify + test per-message **tenant-context injection** for queue consumers; forbid naive `service_role` writes | Very High | **P0 (blocker)** | Cross-tenant data leak | Low (design) | **Very High** |
| R2 | Add **AI PII redaction/minimization + residency routing + per-tenant AI consent** to §8/§9 | Very High | **P0 (blocker)** | Regulatory/compliance failure | Medium | **Very High** |
| R3 | Introduce **tenant-locator indirection** + cell/region design (build later, design now) | Very High | **P0 (blocker)** | 100k-org re-architecture | Low (paper) | **Very High** |
| R4 | Move **entitlement/kill-switch checks off KV** to PG/DO; keep KV for tolerant reads only | High | **P1** | Delayed revocation, billing leakage | Low | High |
| R5 | Add **envelope encryption + `key_version`** for at-rest PII | High | **P1** | Cannot rotate keys | Low | High |
| R6 | Specify **webhook replay protection** (timestamp window + nonce/delivery-id idempotency) | High | **P1** | Forged/duplicate ingestion | Low | High |
| R7 | Replace single provider port with **capability-typed provider families** | High | **P1** | Leaky abstraction, rewrites | Medium | High |
| R8 | Add **per-tenant AI token budgets** tied to Billing entitlements | High | **P1** | Cost runaway | Low | High |
| R9 | Define **AI memory lifecycle** (summarize/tier/expire) | Medium | **P2** | Cost + retrieval decay | Medium | Medium |
| R10 | Adopt **Cloudflare Workflows** for durable orchestration instead of a bespoke Workflow Engine | High | **P1** | Reinventing durable execution | Medium | High |
| R11 | Make architecture boundaries **compile-time enforced** + non-skippable CI fitness test | Medium | **P2** | Boundary erosion over time | Low | High |
| R12 | Fix §3 **module taxonomy**: relabel platform services vs bounded contexts; remove/fold #19; resolve AI Runtime identity | Medium | **P1** | Responsibility smear | Low | High |
| R13 | Specify **cross-context read-model pattern + saga/compensation** for multi-context flows | High | **P1** | Stale UX, orphaned workflows | Medium | High |
| R14 | Specify **OAuth token lifecycle** (encryption, refresh, revoke, re-consent) in Provider Layer | High | **P1** | Broken integrations, security | Medium | High |
| R15 | Partition the **outbox relay**; define realtime subscription budget + polling fallback | Medium | **P2** | Throughput ceiling | Medium | Medium |
| R16 | Add **RLS policy test suite** + `SECURITY DEFINER` helper + indexed tenancy mandate | High | **P1** | Silent policy holes | Low | High |
| R17 | Add **groundedness/eval harness** + quality-tier-aware failover for AI | Medium | **P2** | Hallucinated recommendations | Medium | Medium |
| R18 | State the **modular-monolith reality** and shared-kernel governance explicitly | Low | **P2** | False expectations | Low | Medium |

### Recommended disposition
- **Before Phase B:** amend the Constitution to resolve **R1, R2, R3** (blockers) and the P1 items that are pure paper-cost (**R4, R5, R6, R10, R12, R14, R16**). These are hours of design that prevent months of rework — exactly the intent of RC1.
- **During Phase 1 (Bootstrap):** honor R11 (compile-time boundaries) and R16 (RLS test scaffold) since they are infrastructure, not business logic — they belong in the bootstrap itself.
- **Deferred to their own phases:** R7, R8, R9, R13, R15, R17 attach to the contexts (Provider, AI, Automation) that Phase 1 does not build.

---

### Reviewer's closing note
This architecture earns its approval. The concentration of risk is its strength: rather than diffuse mediocrity, it has a handful of sharp, nameable holes — and every one of them is cheaper to close in this document than in code. Close the three blockers on paper, fold the paper-cost P1s into the Constitution as amending ADRs, and Zenno enters Phase B on a genuinely enterprise-grade foundation.

**No architecture was changed by this review. No code, scaffold, or repository modification was produced. Liberty Tracker remains 100% untouched.**
