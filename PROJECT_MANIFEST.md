# PROJECT MANIFEST — Zenno Enterprise

> The identity card of the project. Loaded during every phase pre-flight (Implementation Checklist §0).

## Identity

- **Name:** Zenno Enterprise
- **Owner:** LibertyTechnology (`libertycanais`)
- **Repository:** `https://github.com/libertycanais/zenno-enterprise` (official implementation repository)
- **Type:** AI-native, multi-tenant enterprise growth platform
- **Independence:** a standalone platform. Reuses **knowledge** (not code) from the Liberty Tracker project.

## Program status

| Program                  | Status                              |
| ------------------------ | ----------------------------------- |
| Architecture Program     | ✅ Closed                           |
| Engineering Program v1.0 | 🟢 Started (PR-001)                 |
| Current phase            | PR-001 — Documentation Import       |
| Next phase               | PR-002 — Repository Bootstrap (B.1) |

## Official stack

Next.js 15 · React 19 · TypeScript · Hono · Cloudflare Workers · Supabase (Postgres + Auth + RLS + Storage + Realtime + Vault) · Drizzle ORM · pnpm monorepo (+Turborepo) · Tailwind · shadcn/ui · TanStack Query · Zod · Vitest · Playwright · GitHub Actions · Cloudflare Queues / Durable Objects / KV / Workflows.

## Architecture principles

Clean Architecture · Domain-Driven Design · Event-Driven · Multi-tenant by design · Row Level Security · Zero Trust · Feature Flags · Observability First · AI Native · Security by Design · Statelessness.

## Governance (binding)

- **Single source of truth:** `docs/architecture/ZENNO_ENTERPRISE_BASELINE_v1.0.md`
- **Decision Log:** `docs/architecture/ARCHITECTURE_DECISION_LOG.md` (Z-001 → Z-027)
- **Phase gates:** `docs/architecture/IMPLEMENTATION_CHECKLIST.md`
- **Mandatory PR body:** `.github/PULL_REQUEST_TEMPLATE.md`
- **Standing directives:** Architecture Freeze v2.0 (Z-023) · ADR Immutability (Z-024) · AI Collaboration Policy (Z-025) · Engineering Principle v1.0 (Z-026) · Optimize-for-next-engineer (Z-027).

## Readiness

Architecture Readiness Score: **9.4/10** (RC1 blockers closed, all P1 recommendations resolved). No Critical/High residual risk.

## Reference index

See `docs/architecture/README.md` for the full annotated index of architecture documents.
