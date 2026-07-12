"use client";

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Separator,
  Skeleton,
  colorTokenGroups,
  spacingTokens,
  radiusTokens,
} from "@zenno/ui";
import { ThemeToggle } from "../../components/theme-toggle";
import { AsyncDemo } from "./async-demo";
import { DemoForm } from "./demo-form";

/**
 * DESIGN SYSTEM FOUNDATION PREVIEW — engineering handoff surface (B.5).
 *
 * This is NOT the Zenno product dashboard. It exists to let the CTO and the
 * future Lovable workflow visually verify the tokens, theme, and primitives
 * that ship in @zenno/ui. No business data, no KPIs, no AI insights.
 */
export default function DesignPreviewPage() {
  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-10 p-8">
      <header className="flex items-start justify-between gap-4">
        <div>
          <Badge variant="warning">Engineering preview — not the product UI</Badge>
          <h1 className="mt-2 text-3xl font-semibold">Design System Foundation Preview</h1>
          <p className="mt-1 max-w-2xl text-muted-foreground">
            Visual verification surface for the tokens, theme, and primitives shipped in{" "}
            <code className="font-mono text-sm">@zenno/ui</code>. Final product visual identity is
            defined separately — see the Lovable UI Integration Guide.
          </p>
        </div>
        <ThemeToggle />
      </header>

      <section aria-labelledby="typography-heading" className="flex flex-col gap-3">
        <h2 id="typography-heading" className="text-xl font-semibold">
          Typography
        </h2>
        <div className="flex flex-col gap-1">
          <p className="text-3xl font-semibold">Heading 3xl / semibold</p>
          <p className="text-xl font-semibold">Heading xl / semibold</p>
          <p className="text-base">Body base / regular</p>
          <p className="text-sm text-muted-foreground">Small / muted-foreground</p>
          <p className="font-mono text-sm">Monospace — font-mono</p>
        </div>
      </section>

      <Separator />

      <section aria-labelledby="colors-heading" className="flex flex-col gap-4">
        <h2 id="colors-heading" className="text-xl font-semibold">
          Semantic colors
        </h2>
        {colorTokenGroups.map((group) => (
          <div key={group.name} className="flex flex-col gap-2">
            <h3 className="text-sm font-medium text-muted-foreground">{group.name}</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {group.tokens.map((token) => (
                <div key={token.key} className="flex flex-col gap-1">
                  <div
                    className={`h-12 rounded-[var(--radius-md)] border border-border ${token.twClass}`}
                  />
                  <span className="text-xs text-muted-foreground">{token.key}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      <Separator />

      <section aria-labelledby="spacing-heading" className="flex flex-col gap-3">
        <h2 id="spacing-heading" className="text-xl font-semibold">
          Spacing scale
        </h2>
        <div className="flex flex-wrap items-end gap-3">
          {spacingTokens.map((token) => (
            <div key={token.key} className="flex flex-col items-center gap-1">
              <div className={`bg-primary ${token.twClass}`} />
              <span className="text-xs text-muted-foreground">{token.key}</span>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="radius-heading" className="flex flex-col gap-3">
        <h2 id="radius-heading" className="text-xl font-semibold">
          Radius scale
        </h2>
        <div className="flex flex-wrap gap-3">
          {radiusTokens.map((token) => (
            <div key={token.key} className="flex flex-col items-center gap-1">
              <div className={`h-12 w-12 bg-secondary ${token.twClass}`} />
              <span className="text-xs text-muted-foreground">{token.key}</span>
            </div>
          ))}
        </div>
      </section>

      <Separator />

      <section aria-labelledby="primitives-heading" className="flex flex-col gap-6">
        <h2 id="primitives-heading" className="text-xl font-semibold">
          Primitives
        </h2>

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium text-muted-foreground">
            Button — variants &amp; sizes
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Destructive</Button>
            <Button variant="primary" disabled>
              Disabled
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm">Small</Button>
            <Button size="md">Medium</Button>
            <Button size="lg">Large</Button>
          </div>
        </div>

        <div className="flex max-w-sm flex-col gap-2">
          <h3 className="text-sm font-medium text-muted-foreground">Input &amp; Label</h3>
          <Label htmlFor="preview-input">Example field</Label>
          <Input id="preview-input" placeholder="Type here…" />
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium text-muted-foreground">Card</h3>
          <Card className="max-w-sm">
            <CardHeader>
              <CardTitle>Card title</CardTitle>
              <CardDescription>Card description text.</CardDescription>
            </CardHeader>
            <CardContent>Card body content.</CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium text-muted-foreground">Badge — variants</h3>
          <div className="flex flex-wrap gap-2">
            <Badge>Default</Badge>
            <Badge variant="primary">Primary</Badge>
            <Badge variant="success">Success</Badge>
            <Badge variant="warning">Warning</Badge>
            <Badge variant="destructive">Destructive</Badge>
            <Badge variant="outline">Outline</Badge>
          </div>
        </div>

        <div className="flex max-w-sm flex-col gap-2">
          <h3 className="text-sm font-medium text-muted-foreground">Skeleton</h3>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </section>

      <Separator />

      <section aria-labelledby="query-heading" className="flex flex-col gap-3">
        <h2 id="query-heading" className="text-xl font-semibold">
          Async wiring demo (TanStack Query)
        </h2>
        <p className="text-sm text-muted-foreground">
          Loads a static list after a simulated delay — proves the query wiring, not real data.
        </p>
        <AsyncDemo />
      </section>

      <section aria-labelledby="form-heading" className="flex max-w-sm flex-col gap-3">
        <h2 id="form-heading" className="text-xl font-semibold">
          Form wiring demo (React Hook Form + Zod)
        </h2>
        <DemoForm />
      </section>
    </main>
  );
}
