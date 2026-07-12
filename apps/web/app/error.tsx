"use client";

import { useEffect } from "react";
import { Button } from "@zenno/ui";

/** Route-segment error boundary (App Router convention). Foundation only — no product error UX. */
export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Structured client-side error surfacing is a later-phase observability
    // concern; for the foundation we log to the console only.
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="text-sm text-muted-foreground">
        An unexpected error occurred in this route segment.
      </p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
