import { defineConfig, devices } from "@playwright/test";

/**
 * Dashboard smoke tests.
 *
 * They run against a dashboard that is already up, with the bot API behind it:
 *   pnpm start:bot                              (bot API on port 4000)
 *   pnpm build:dashboard && pnpm start:dashboard (dashboard on port 3000)
 *   pnpm test:e2e
 *
 * Settings (all optional):
 *   E2E_BASE_URL        dashboard address, default http://localhost:3000
 *   E2E_ADMIN_EMAIL     default admin@vyro.demo
 *   E2E_ADMIN_PASSWORD  default vyro-demo-2026
 *   E2E_CHROMIUM_PATH   path to a Chromium binary when the bundled browser is not installed
 */
const chromiumPath = process.env.E2E_CHROMIUM_PATH;

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  // The tests share one demo store, so they run one after another.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    locale: "en-GB",
    trace: "off",
    screenshot: "only-on-failure",
    launchOptions: chromiumPath ? { executablePath: chromiumPath } : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
});
