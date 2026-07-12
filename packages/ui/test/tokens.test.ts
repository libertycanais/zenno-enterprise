import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { colorTokenGroups, spacingTokens, radiusTokens, elevationTokens } from "../src/tokens";

const cssPath = resolve(dirname(fileURLToPath(import.meta.url)), "../src/styles/tokens.css");
const css = readFileSync(cssPath, "utf8");

describe("design token manifest matches the CSS source", () => {
  const allEntries = [
    ...colorTokenGroups.flatMap((g) => g.tokens),
    ...spacingTokens,
    ...radiusTokens,
    ...elevationTokens,
  ];

  it("declares at least one token per category", () => {
    expect(colorTokenGroups.length).toBeGreaterThan(0);
    expect(spacingTokens.length).toBeGreaterThan(0);
    expect(radiusTokens.length).toBeGreaterThan(0);
    expect(elevationTokens.length).toBeGreaterThan(0);
  });

  it("has every manifest cssVar declared in :root", () => {
    for (const entry of allEntries) {
      expect(
        css.includes(`${entry.cssVar}:`),
        `${entry.cssVar} must be declared in tokens.css`,
      ).toBe(true);
    }
  });

  it("overrides every color token in the .dark block", () => {
    const darkBlock = css.split(".dark {")[1] ?? "";
    for (const entry of colorTokenGroups.flatMap((g) => g.tokens)) {
      expect(
        darkBlock.includes(`${entry.cssVar}:`),
        `${entry.cssVar} must be overridden in .dark`,
      ).toBe(true);
    }
  });

  it("respects prefers-reduced-motion for motion tokens", () => {
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });
});
