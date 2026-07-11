import { defineConfig } from "@playwright/test";

// Baseline E2E config. Not part of the CI Quality Gate yet (no app to serve
// until apps/web lands in phase B.5). Run manually with `pnpm test:e2e`.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    trace: "on-first-retry",
  },
});
