import { defineWorkspace } from "vitest/config";

/**
 * Vitest workspace. Each project runs from its own root so module resolution
 * uses the correct per-package dependencies (pnpm workspace).
 */
const project = (name: string, root: string) => ({
  test: { name, root, include: ["test/**/*.test.ts"], environment: "node" as const },
});

export default defineWorkspace([
  { test: { name: "root", root: ".", include: ["tests/**/*.test.ts"], environment: "node" } },
  project("api", "apps/api"),
  project("workers", "apps/workers"),
  project("database", "packages/database"),
  project("testing", "packages/testing"),
  project("security", "packages/security"),
  project("config", "packages/config"),
  project("shared", "packages/shared"),
]);
