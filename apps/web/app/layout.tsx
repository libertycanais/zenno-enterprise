import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "../components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Zenno Enterprise",
  description: "Engineering shell — apps/web foundation (phase B.5).",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning is required by next-themes: it sets the
    // `class`/`style` attribute on <html> from a pre-paint inline script, which
    // otherwise trips React's SSR/CSR mismatch warning for this one element.
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
