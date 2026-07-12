/**
 * Structured manifest of the semantic design tokens declared in
 * `styles/tokens.css`. Single source of truth for anything that needs to
 * *enumerate* tokens (e.g. the design-system preview page) — consumers must
 * not hand-roll a second list that can drift from the CSS.
 */
export interface TokenEntry {
  key: string;
  cssVar: string;
  twClass: string;
}

export interface TokenGroup {
  name: string;
  tokens: TokenEntry[];
}

export const colorTokenGroups: TokenGroup[] = [
  {
    name: "Surfaces",
    tokens: [
      { key: "background", cssVar: "--background", twClass: "bg-background" },
      { key: "foreground", cssVar: "--foreground", twClass: "text-foreground" },
      { key: "surface", cssVar: "--surface", twClass: "bg-surface" },
      { key: "surface-muted", cssVar: "--surface-muted", twClass: "bg-surface-muted" },
      { key: "border", cssVar: "--border", twClass: "border-border" },
      { key: "ring", cssVar: "--ring", twClass: "ring-ring" },
    ],
  },
  {
    name: "Brand & semantic",
    tokens: [
      { key: "primary", cssVar: "--primary", twClass: "bg-primary" },
      { key: "secondary", cssVar: "--secondary", twClass: "bg-secondary" },
      { key: "accent", cssVar: "--accent", twClass: "bg-accent" },
      { key: "destructive", cssVar: "--destructive", twClass: "bg-destructive" },
      { key: "warning", cssVar: "--warning", twClass: "bg-warning" },
      { key: "success", cssVar: "--success", twClass: "bg-success" },
      { key: "info", cssVar: "--info", twClass: "bg-info" },
      { key: "muted", cssVar: "--muted", twClass: "bg-muted" },
    ],
  },
];

export const spacingTokens: TokenEntry[] = [
  { key: "xs", cssVar: "--space-xs", twClass: "p-[var(--space-xs)]" },
  { key: "sm", cssVar: "--space-sm", twClass: "p-[var(--space-sm)]" },
  { key: "md", cssVar: "--space-md", twClass: "p-[var(--space-md)]" },
  { key: "lg", cssVar: "--space-lg", twClass: "p-[var(--space-lg)]" },
  { key: "xl", cssVar: "--space-xl", twClass: "p-[var(--space-xl)]" },
];

export const radiusTokens: TokenEntry[] = [
  { key: "sm", cssVar: "--radius-sm", twClass: "rounded-[var(--radius-sm)]" },
  { key: "md", cssVar: "--radius-md", twClass: "rounded-[var(--radius-md)]" },
  { key: "lg", cssVar: "--radius-lg", twClass: "rounded-[var(--radius-lg)]" },
  { key: "full", cssVar: "--radius-full", twClass: "rounded-[var(--radius-full)]" },
];

export const elevationTokens: TokenEntry[] = [
  { key: "sm", cssVar: "--elevation-sm", twClass: "shadow-[var(--elevation-sm)]" },
  { key: "md", cssVar: "--elevation-md", twClass: "shadow-[var(--elevation-md)]" },
  { key: "lg", cssVar: "--elevation-lg", twClass: "shadow-[var(--elevation-lg)]" },
];
