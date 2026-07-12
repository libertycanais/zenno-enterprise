"use client";

import { useState, type ReactNode } from "react";
import { ThemeProvider } from "next-themes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * App-wide providers. A single `QueryClient` per browser session (created in
 * `useState` so it survives re-renders but not navigations away from the app).
 * `ThemeProvider` (next-themes) toggles the `dark` class on `<html>` and reads
 * `localStorage`/system preference before paint (see root layout for the
 * `suppressHydrationWarning` pairing that avoids a hydration mismatch).
 */
export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </ThemeProvider>
  );
}
