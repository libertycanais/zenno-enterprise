import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Foundation smoke / architecture-fitness placeholder.
 * Real import-boundary and RLS fitness tests are layered in from phase B.4/B.3.
 */
describe("repository foundation", () => {
  it("declares a private pnpm workspace", () => {
    const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")) as {
      private?: boolean;
      packageManager?: string;
    };
    expect(pkg.private).toBe(true);
    expect(pkg.packageManager ?? "").toContain("pnpm");
  });

  it("defines the apps and packages workspace roots", () => {
    expect(existsSync(resolve(root, "pnpm-workspace.yaml"))).toBe(true);
    expect(existsSync(resolve(root, "apps"))).toBe(true);
    expect(existsSync(resolve(root, "packages"))).toBe(true);
  });

  it("ships the frozen architecture baseline", () => {
    expect(existsSync(resolve(root, "docs/architecture/ZENNO_ENTERPRISE_BASELINE_v1.0.md"))).toBe(
      true,
    );
  });
});
