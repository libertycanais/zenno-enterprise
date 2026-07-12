"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Button } from "@zenno/ui";

const ORDER = ["light", "dark", "system"] as const;
type ThemeChoice = (typeof ORDER)[number];

/** Cycles light → dark → system, with an accessible label announcing the current choice. */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  // Avoid rendering theme-dependent text before mount (would mismatch SSR).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const current = (mounted ? (theme as ThemeChoice) : undefined) ?? "system";
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => setTheme(next)}
      aria-label={`Theme: ${current}. Activate to switch to ${next}.`}
      data-testid="theme-toggle"
      data-current-theme={mounted ? current : undefined}
    >
      Theme: {mounted ? current : "…"}
    </Button>
  );
}
