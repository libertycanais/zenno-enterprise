# B5 — Frontend Foundation Report

> **PR:** PR-006 — B.5 Frontend Foundation · **Branch:** `feat/b5-frontend-foundation` · **Date:** 2026-07-12
> **Result:** ✅ Complete. Quality Gate green (96 unit/component tests + 5 real-browser Playwright tests); production build succeeds; a real hydration bug was found and fixed during verification.

## Executive summary

Establishes the frontend foundation: `@zenno/ui` (semantic design tokens, theme-ready primitives: Button, Input, Label, Card, Badge, Separator, Skeleton), a themed `apps/web` shell (light/dark via `next-themes`, no hydration mismatch), and a **Design System Foundation Preview** at `/design-preview` for visual QA — explicitly not the product UI. TanStack Query + React Hook Form + Zod are wired end-to-end using a demo (non-business) schema in `@zenno/shared`. A `docs/development/LOVABLE_UI_INTEGRATION_GUIDE.md` defines the operational boundary for future product-screen work. No business modules, no auth screens, no fake business data. **A genuine bug was found and fixed during browser verification** (§ "A real bug found during verification").

## Files created

**`packages/ui`** — `package.json`, `tsconfig.json`, `vitest.config.ts`; `src/{index.ts, tokens.ts, lib/{cn.ts, variants.ts}, styles/tokens.css, primitives/{Button,Input,Label,Card,Badge,Separator,Skeleton}.tsx}`; `test/{setup.ts, button, cn, separator, tokens}.test.{ts,tsx}`.

**`apps/web`** — `components/{providers.tsx, theme-toggle.tsx}`; `app/{error.tsx, not-found.tsx}`; `app/design-preview/{layout.tsx, page.tsx, async-demo.tsx, demo-form.tsx}`; `vitest.config.ts`; `test/{setup.ts, theme-toggle, demo-form, home-page}.test.tsx`.

**`packages/shared`** — `src/validation.ts` (demo schema); `test/validation.test.ts`.

**Root** — `e2e/{home, theme-switching, keyboard-focus}.spec.ts`; `docs/development/LOVABLE_UI_INTEGRATION_GUIDE.md`; this report.

## Files modified

`apps/web/{package.json, next.config.mjs, tailwind.config.ts, app/globals.css, app/layout.tsx, app/page.tsx}`; `packages/shared/{package.json, src/index.ts}` (added the demo schema export + zod dep); `playwright.config.ts` (real `webServer`); `vitest.workspace.ts` (+`ui`, `+web` projects); `tests/fitness/architecture.test.ts` (+4 frontend-boundary assertions); `.github/workflows/ci.yml` (+Playwright install & E2E step); `pnpm-lock.yaml`.

**Removed:** `e2e/example.spec.ts` (superseded placeholder). `app/loading.tsx` was created then removed within this same session before any commit — see below; it never entered git history.

## Frontend topology

```mermaid
graph TB
  subgraph "packages/ui (design system)"
    Tokens["styles/tokens.css — semantic CSS vars, light+dark"]
    TokenManifest["tokens.ts — structured manifest (single source)"]
    Prims["primitives/* — Button·Input·Label·Card·Badge·Separator·Skeleton"]
  end
  subgraph "apps/web (Next.js 15 shell)"
    Layout["app/layout.tsx — suppressHydrationWarning + Providers"]
    Providers["components/providers.tsx — ThemeProvider + QueryClientProvider"]
    Home["app/page.tsx — engineering shell"]
    Preview["app/design-preview/** — design-system preview (NOT product UI)"]
  end
  Tokens -->|"@import"| Layout
  TokenManifest --> Preview
  Prims --> Home
  Prims --> Preview
  Shared["@zenno/shared — demoSearchSchema"] --> Preview
```

Three independent surfaces remain: `apps/api`, `apps/workers` (untouched this phase), `apps/web` (evolved). No cross-app imports.

## apps/web architecture

App Router shell: `layout.tsx` (root, `suppressHydrationWarning` for next-themes) → `Providers` (client: `ThemeProvider attribute="class"` + a per-session `QueryClient`) → routes. `error.tsx` (segment error boundary, logs + reset button), `not-found.tsx` (neutral 404). `page.tsx` is the neutral engineering shell (unchanged content, now themed + linked to the preview). `design-preview/` is a dedicated route: a server `layout.tsx` carries `metadata` (client pages can't export it), the client `page.tsx` renders the preview content.

## @zenno/ui architecture

Explicit `exports: { ".": "./src/index.ts", "./styles.css": "./src/styles/tokens.css" }` — no deep imports possible. `cn()` (clsx + tailwind-merge) and a shared `focusRing`/`disabledState` class fragment used by every interactive primitive. Primitives are plain `forwardRef` components over native elements (no unnecessary Radix dependency: `Label` is a real `<label>`, `Separator` uses `role="separator"` directly) — `class-variance-authority` only where real variants exist (Button, Badge).

## Design Token model

`styles/tokens.css`: semantic CSS custom properties — surfaces (`background`, `foreground`, `surface`, `surface-muted`, `border`, `ring`), brand/semantic (`primary`, `secondary`, `accent`, `destructive`, `warning`, `success`, `info`, `muted`, each with a `-foreground` pair), plus `--space-*`, `--radius-*`, `--font-*`, `--elevation-*`, `--motion-*`. `tokens.ts` is the **single structured manifest** (no second hand-maintained list) consumed by the preview page; a test (`tokens.test.ts`) asserts every manifest entry is actually declared in the CSS, in both `:root` and `.dark`. `apps/web/tailwind.config.ts` maps semantic Tailwind color names to `hsl(var(--x) / <alpha-value>)`.

## Theme model

`next-themes` (`attribute="class"`, `defaultTheme="system"`, `enableSystem`) + `darkMode: "class"` in Tailwind. No flash: the theme script runs pre-paint; `suppressHydrationWarning` on `<html>` scopes React's hydration-warning suppression to exactly the one element next-themes legitimately mutates before hydration. `ThemeToggle` avoids a text/attribute mismatch by rendering the same placeholder ("Theme: …") on server and on the client's first render, only switching to the real value after `mounted` flips in `useEffect` — **verified in a real browser to cycle system → light → dark correctly and persist across reload** (Playwright).

## shadcn/ui foundation

Pattern adopted (CVA + `cn()` + Tailwind, no component-catalog bloat), not the CLI/registry — foundational primitives only, each justified by B.5 scope: Button, Input, Label, Card (+Header/Title/Description/Content/Footer), Badge, Separator, Skeleton. No Radix dependency added (kept to 3 runtime deps: `class-variance-authority`, `clsx`, `tailwind-merge`).

## Accessibility foundation

Keyboard focus: `focusRing` (`focus-visible:ring-2` + offset) on every interactive primitive — **Playwright-verified**: Tab reaches the toggle, Enter activates it. Semantic HTML: real `<button>`/`<label>`/`<input>`, `role="separator"`/`role="status"` where no native element fits. Accessible labels: `ThemeToggle`'s `aria-label` states current + next state; form errors use `role="alert"` + `aria-describedby`. Reduced motion: `tokens.css` zeroes `--motion-*` under `prefers-reduced-motion: reduce`; `Skeleton` adds `motion-reduce:animate-none`. **Not claimed as a WCAG audit** — no formal audit was performed.

## Lovable integration boundary

`docs/development/LOVABLE_UI_INTEGRATION_GUIDE.md` (operational, does not touch `docs/architecture/**`): what may/must-not be modified, how to consume `@zenno/ui`/tokens, how to propose new primitives, and explicit prohibitions (no direct DB access, no secrets in client code, no bypassing the API/provider boundary, no duplicating shared primitives) — with a practical pre-PR checklist.

## Architecture fitness results

✅ All pass, including 4 new B.5 assertions: `@zenno/ui` has no dependency on `database`/`security`/`providers`/DB drivers; `apps/web` has no direct dependency on those same packages; no forbidden secret identifiers (`DATABASE_URL`, `SERVICE_ROLE`, `CLOUDFLARE_API_TOKEN`, `JWT_SECRET`, `API_SECRET`) anywhere in `apps/web` source; no app-to-app imports from `apps/web`'s `app/`/`components/` (extends rule 7 to Next's non-`/src/` convention). Plus all prior B.2–B.4 assertions (22 total).

## Tests added

**96 unit/component tests** (was 71): `@zenno/ui` (Button 4, cn 2, Separator/Skeleton 3, tokens-vs-CSS 4); `apps/web` (theme-toggle 3, demo-form 2, home-page 1); `@zenno/shared` (demo schema 2); fitness (+4, total 22). **5 Playwright E2E tests** (new): home render + zero console errors; theme hydrate/switch/persist-across-reload; dark background token applied; keyboard Tab+Enter toggles theme; form accessible-error-on-invalid-submit.

## Playwright results

`pnpm test:e2e` (real Chromium, against `next start` on a built app): **5/5 passed**, ~10–23s. Wired into CI after the Build step (needs `.next`), with `playwright install --with-deps chromium` and a report artifact upload on failure.

## Quality Gate results

| Check            | Result                                                                                              |
| ---------------- | --------------------------------------------------------------------------------------------------- |
| `pnpm lint`      | ✅ exit 0                                                                                           |
| `pnpm typecheck` | ✅ exit 0 (12 applicable projects; `apps/web` type-checked by `next build`, per the B.2 convention) |
| `pnpm test`      | ✅ 96 passed / 26 files                                                                             |
| `pnpm build`     | ✅ all apps (web: 3 routes — `/`, `/_not-found`, `/design-preview`)                                 |
| `pnpm test:e2e`  | ✅ 5 passed / 5 (Playwright, Chromium)                                                              |

## CI results

`.github/workflows/ci.yml` now runs, in order: install → lint → typecheck → test → build → **install Playwright Chromium → E2E**, with a report-artifact upload on E2E failure. Verified locally end-to-end before pushing.

## Decisions taken

- **D1 — Removed the root `app/loading.tsx`.** Originally added "to demonstrate the Skeleton primitive," but nothing on any current route actually suspends (no server data fetching), so it created a **functionally unnecessary ambient Suspense boundary** wrapping every route sharing the root layout. During live-browser verification this boundary's reveal step did not complete in the sandboxed preview environment, leaving the entire app hydration-inert (see "A real bug found during verification" below). Removing it (a) fixes that, (b) is the correct call under Build Less/Z-026 — the Skeleton primitive is still demonstrated, directly, in the `/design-preview` primitives section, which is its actual justified use. _No functionality lost; a route-level `loading.tsx` can be added later, scoped to a route that genuinely streams, if/when one exists._
- **D2 — No Radix primitives added.** `Label`/`Separator` use plain semantic HTML (`<label htmlFor>`, `role="separator"`) instead of `@radix-ui/react-label`/`-separator`, avoiding two dependencies with no accessibility loss for these specific primitives (Build Less).
- **D3 — Demo Zod schema placed in `@zenno/shared`, not `@zenno/types`.** The Baseline's B.5 checklist row explicitly says "using `packages/shared` schemas." `@zenno/types` is the canonical owner of _cross-runtime event contracts_ (Z-011); `demoSearchSchema` is a UI-facing validation schema, a different kind of thing, and is clearly commented as foundation-only (not a business/event contract) to avoid confusion with the fitness suite's "one canonical envelope owner" rule.
- **D4 — `apps/web` type-checking stays via `next build`** (no standalone `typecheck` script), consistent with B.2's Decision D3 (avoids a duplicate/racy `next-env.d.ts` generation issue).
- **D5 — Playwright `webServer` uses `cwd: "apps/web"` + `next start -p 3100`** rather than `pnpm --filter`, after the filter+`--`-args form mis-parsed in this environment; the direct form is also simpler and CI-portable.

## ADRs referenced

Implements/honors: **Z-008** (pnpm + Turborepo monorepo, `packages/ui` per the approved layout), **Z-026** (every line of code must earn its existence — directly drove D1/D2), **Z-027** (optimize for the next engineer — the Lovable guide exists precisely for this). **No new ADR** — no architecture-level decision was made; D1–D5 are implementation-level.

## Risks

- **R1 — No formal accessibility audit.** Foundations (focus-visible, semantic HTML, reduced-motion) are in place and spot-verified (Playwright keyboard test), but this is not a WCAG conformance claim. _Medium, tracked for a dedicated audit before the product ships._
- **R2 — Token _values_ are a neutral placeholder**, not final brand identity — by design (Lovable guide §2), but worth flagging so it isn't mistaken for "done" visual design. _Low, expected._
- **R3 — Suspense/streaming SSR is sensitive to the hosting environment** (this phase's actual finding): a root-level `loading.tsx` (or any Suspense boundary that never resolves its reveal step) can leave the whole app hydration-inert with **zero console errors** — silent failure mode. Mitigated here by removal + a real-browser E2E regression test (`theme-switching.spec.ts`) that would fail immediately if this recurs. _Low now, but worth remembering if `loading.tsx` files are reintroduced in later phases — verify with Playwright, not just `next build` success._
- **R4 — `@tanstack/react-query`, `react-hook-form`, `@hookform/resolvers`, `next-themes` are new runtime dependencies** of `apps/web` with no prior B.2–B.4 precedent; versions pinned in `package.json`, no known CVEs at time of writing. _Low._

## Warnings

- The Design System Preview (`/design-preview`) is **not linked from any product navigation** and carries an explicit "engineering preview — not the product UI" badge; it should not be mistaken for design sign-off on the final product.
- `packages/ui`'s token _values_ will very likely change once real brand direction is set — the token _names_ (the actual architectural contract) should not.

## A real bug found during verification

While performing live-browser verification (per the UI-change workflow), the design-preview page rendered correct static HTML but **never became interactive** — zero React fiber attachment on any element, `data-current-theme` stuck `undefined`, clicks did nothing — with **no console error at all**. Root cause: the root `app/loading.tsx` wrapped every route in an implicit Suspense boundary (`<div id="S:0" hidden>`) whose reveal step silently never completed in this environment. Confirmed via: (1) raw `curl` of the SSR HTML — correct and clean; (2) DOM inspection showing the `hidden` wrapper and zero `__react*` properties on interior nodes; (3) removing `loading.tsx` immediately fixed hydration (`hasReactProps: true`, correct theme text, working clicks) — verified both via direct DOM/event inspection and, definitively, via 5 passing Playwright tests in a real, independent Chromium instance. This is now also a permanent **regression test** (`e2e/theme-switching.spec.ts`), so if a future `loading.tsx`/Suspense boundary reintroduces the same failure mode, CI catches it.

## Explicit deferred business modules

Marketing, Executive, Copilot, CRM, Finance, Billing, Workspace, Google Ads interfaces, auth screens, and any real business data/API integration — **none built, none scaffolded**. `apps/web` has no data fetching from business APIs (none exist yet). The final Zenno dashboard's IA and visual identity are explicitly out of scope (Lovable's domain, guided by `LOVABLE_UI_INTEGRATION_GUIDE.md`).

## Status

**PR-006 complete. STOP for CTO approval.** This is the final micro-phase of Phase B. No business modules started. Liberty Tracker untouched (work in the `zenno-enterprise` clone). Do not start business modules or Phase C.
