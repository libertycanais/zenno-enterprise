import Link from "next/link";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@zenno/ui";
import { ThemeToggle } from "../components/theme-toggle";

export const dynamic = "force-dynamic";

/**
 * Neutral engineering shell. Final product UX/UI is delivered separately —
 * this page intentionally stays minimal and only proves the runtime + design
 * system foundation work. No business data, no product screens.
 */
export default function HomePage() {
  const environment = process.env.NODE_ENV;
  const renderedAt = new Date().toISOString();

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Zenno Enterprise</h1>
          <p className="text-muted-foreground">
            Engineering shell — apps/web foundation (phase B.5).
          </p>
        </div>
        <ThemeToggle />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Runtime diagnostics</CardTitle>
          <CardDescription>Foundation metadata, not a product dashboard.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <dt className="font-medium">Environment</dt>
            <dd className="text-muted-foreground">{environment}</dd>
            <dt className="font-medium">Rendered at</dt>
            <dd className="text-muted-foreground">{renderedAt}</dd>
          </dl>
        </CardContent>
      </Card>

      <div className="flex items-center gap-2">
        <Badge variant="outline">Foundation</Badge>
        <Link href="/design-preview" className="text-sm font-medium text-primary underline">
          View the design-system foundation preview →
        </Link>
      </div>

      <p className="text-xs text-muted-foreground">
        Intentionally minimal. Product design and business screens are out of scope for this phase.
      </p>
    </main>
  );
}
