# Lovable UI Integration Guide

> **Status:** Operational guidance, not architecture. This document does **not** modify `docs/architecture/**` (frozen — Architecture Freeze v2.0, ADR Z-023) or any approved ADR. It explains how product-screen design work (via Lovable or any other design workflow) plugs into the B.5 frontend foundation without becoming the owner of backend architecture.
>
> **Audience:** whoever designs and builds the final Zenno product screens. **Not** required reading for backend/infrastructure phases.

## 1. What this foundation is (and isn't)

B.5 shipped an **engineering foundation**, not the product:

- `packages/ui` (`@zenno/ui`): accessible primitives (Button, Input, Label, Card, Badge, Separator, Skeleton) + semantic design tokens + a token manifest.
- `apps/web`: Next.js 15 App Router shell — root layout, theme provider, error/not-found boundaries, and a **Design System Foundation Preview** at `/design-preview` for visual QA of tokens/theme/primitives.

**The final Zenno dashboard, its information architecture, and its visual identity are not defined here.** `/design-preview` is an engineering handoff surface, explicitly labeled as such in its own UI — it is never linked from product navigation and must not be mistaken for a real screen.

## 2. What Lovable MAY modify

- Add new **route segments** under `apps/web/app/**` for actual product screens (e.g. `app/dashboard/...`), composing `@zenno/ui` primitives and Tailwind's semantic utility classes (`bg-primary`, `text-foreground`, etc.).
- Add new **client components** under `apps/web/components/**` that consume `@zenno/ui` primitives, `@zenno/shared` (schemas/logging contracts), and data through the approved API/provider boundary (§5).
- Propose **new primitives or variants** in `packages/ui` (see §4) when an existing one doesn't cover a real, recurring need.
- Adjust **token values** (colors, radius, spacing) in `packages/ui/src/styles/tokens.css` to refine the final brand expression — the token _names_ (semantic roles) are the contract; their _values_ are exactly what's expected to evolve.
- Add product-specific Tailwind content globs to `apps/web/tailwind.config.ts` if new source directories are introduced.

## 3. What Lovable MUST NOT modify

- `docs/architecture/**` — frozen. Any architecture-impacting need goes through an RFC → ADR (Baseline Part VIII).
- Anything under `apps/api/**`, `apps/workers/**`, or `packages/database/**`, `packages/security/**`, `packages/providers/**`, `packages/config/**` — these are backend/infrastructure, owned by the Engineering Program, not the UI workflow.
- The **semantic token _names_** in `packages/ui/src/tokens.ts` / `styles/tokens.css` (`background`, `primary`, `destructive`, …) — renaming or removing one breaks every consumer and the token-manifest fitness test. Add new tokens; don't rename existing ones without coordinating a change across `@zenno/ui` + `apps/web/tailwind.config.ts`.
- `.github/workflows/ci.yml`, `docs/architecture/IMPLEMENTATION_CHECKLIST.md`, `ARCHITECTURE_DECISION_LOG.md`, `.github/PULL_REQUEST_TEMPLATE.md` — governance, not UI.

## 4. How product screens consume `@zenno/ui`

```ts
import { Button, Card, CardHeader, CardTitle, CardContent, cn } from "@zenno/ui";
```

- Import only from the package root (`@zenno/ui`) — never `@zenno/ui/src/...` (blocked by the package's `exports` map and by the architecture-fitness "no deep imports" rule).
- Compose primitives; don't fork them. If a primitive is close but not quite right, extend it via `className`/`cn()` first. Only add a new primitive (§6) if composition genuinely can't express the need.
- Product-specific one-off styling belongs in the consuming component (`apps/web`), using semantic Tailwind classes — never raw hex/rgb colors, never inline `style={{ color: "#..." }}`.

## 5. How semantic Design Tokens are used

- Reference tokens by **Tailwind utility class** (`bg-surface`, `text-muted-foreground`, `border-border`, `rounded-[var(--radius-md)]`) — never hardcode a color or radius value in a component.
- The canonical token list lives in `packages/ui/src/tokens.ts` (`colorTokenGroups`, `spacingTokens`, `radiusTokens`, `elevationTokens`) and is rendered live at `/design-preview` — check there before inventing a new visual value.
- Dark mode is automatic: every token has a light and dark value (`:root` / `.dark` in `tokens.css`). Never write `dark:` variant overrides for colors that already have a semantic token — add/adjust the token instead.

## 6. How new UI primitives are proposed

1. Confirm the need is real and recurring (used in ≥2 places, or clearly will be) — "every line of code must earn its existence" (ADR Z-026).
2. Add the primitive under `packages/ui/src/primitives/`, following the existing pattern: `forwardRef`, `cn()` for class composition, the shared `focusRing`/`disabledState` fragments for interactive elements, semantic tokens only.
3. Export it from `packages/ui/src/index.ts` (the package's only public surface).
4. Add it to the `/design-preview` primitives section so it's visually reviewable.
5. Add a focused unit test (`packages/ui/test/`) covering its accessible name/role and, if interactive, keyboard behavior.

## 7. Hard prohibitions (enforced by architecture fitness, not just convention)

- **No direct database access.** Product screens never import `@zenno/database`, run SQL, or talk to Postgres/Supabase directly. All data comes through the API layer (`apps/api`) once it exists (later phase).
- **No secrets in client code.** Never reference `DATABASE_URL`, `SERVICE_ROLE_KEY`/`service_role`, `CLOUDFLARE_API_TOKEN`, `JWT_SECRET`, or any provider secret inside `apps/web`. Client bundles are public; secrets belong server-side only. This is checked by the architecture-fitness suite.
- **No bypassing the API/provider boundary.** Don't call third-party provider APIs (Google, Meta, Stripe, etc.) directly from `apps/web` — that's `@zenno/providers` + `apps/api`'s job (future phases).
- **No duplicating shared primitives inside `apps/web`.** If it belongs in the design system, it belongs in `@zenno/ui` — not a local copy in `apps/web/components`.

## 8. Practical checklist before opening a PR

- [ ] No changes under `docs/architecture/**`.
- [ ] No new dependency on `@zenno/database` / `@zenno/security` / `@zenno/providers` from `apps/web`.
- [ ] No secret-like identifiers in client source.
- [ ] New primitives (if any) exported only from `@zenno/ui`'s root, with a token-only styling approach.
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` green.
- [ ] PR uses `.github/PULL_REQUEST_TEMPLATE.md`.

---

Questions about whether something belongs in this workflow vs. requires an architecture change: default to **not changing architecture** and ask. Per the AI Collaboration Policy (Z-025) and the Baseline's closing principle — _architecture is an asset, not an obstacle_ — if a screen seems to require breaking a rule above, that's a signal to open an RFC, not to work around it.
