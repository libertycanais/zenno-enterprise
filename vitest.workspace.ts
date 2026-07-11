import { defineWorkspace } from "vitest/config";

/**
 * Vitest workspace. Each project runs from its own root so module resolution
 * uses the correct per-package dependencies (pnpm workspace).
 */
export default defineWorkspace([
  {
    test: {
      name: "root",
      root: ".",
      include: ["tests/**/*.test.ts"],
      environment: "node",
    },
  },
  {
    test: {
      name: "api",
      root: "apps/api",
      include: ["test/**/*.test.ts"],
      environment: "node",
    },
  },
  {
    test: {
      name: "workers",
      root: "apps/workers",
      include: ["test/**/*.test.ts"],
      environment: "node",
    },
  },
]);
