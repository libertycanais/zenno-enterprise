export const dynamic = "force-dynamic";

/**
 * Neutral engineering shell. Final product UX/UI is delivered separately —
 * this page intentionally stays minimal and only proves the runtime works and
 * exposes development metadata.
 */
export default function HomePage() {
  const environment = process.env.NODE_ENV;
  const renderedAt = new Date().toISOString();

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 p-8">
      <div>
        <h1 className="text-2xl font-semibold">Zenno Enterprise</h1>
        <p className="text-neutral-600">Engineering shell — apps/web foundation (phase B.2).</p>
      </div>
      <dl className="grid grid-cols-2 gap-2 rounded-lg border border-neutral-200 p-4 text-sm">
        <dt className="font-medium">Environment</dt>
        <dd className="text-neutral-600">{environment}</dd>
        <dt className="font-medium">Rendered at</dt>
        <dd className="text-neutral-600">{renderedAt}</dd>
      </dl>
      <p className="text-xs text-neutral-500">
        Intentionally minimal. Product design and business screens are out of scope for this phase.
      </p>
    </main>
  );
}
