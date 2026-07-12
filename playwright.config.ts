import { defineConfig, devices } from "@playwright/test";

/**
 * Focused E2E config for the frontend foundation (B.5). Boots the built
 * apps/web (next start) and runs a small, high-value spec set — real browser
 * behavior (theme persistence/switching, keyboard focus) that unit tests
 * cannot exercise. Requires `pnpm build` to have produced apps/web/.next.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3100",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm exec next start -p 3100",
    cwd: "apps/web",
    url: "http://localhost:3100",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
