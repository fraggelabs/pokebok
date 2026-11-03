import { defineConfig, devices } from "@playwright/test";
import { stagingServerEnv, TURNSTILE_TEST_SITE_KEY } from "./tests/guard/server-env";
import { stagingEnv } from "./tests/guard/staging-env";

// End-to-end tests create throwaway users and write data, so the site under test runs against the
// staging project only. The guard stops the run here (missing, unknown or production project) and
// again in globalSetup (keys staging itself does not accept). .env.local is never read.
const staging = stagingEnv();

const PORT = 3100;
const turnstileSiteKey = process.env.STAGING_TURNSTILE_SITE_KEY ?? TURNSTILE_TEST_SITE_KEY;

// The helpers (test users, API calls) read the same variables as the app.
Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: staging.url,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: staging.publishableKey,
  SUPABASE_SECRET_KEY: staging.secretKey,
  E2E_TURNSTILE: turnstileSiteKey ? "1" : "",
});

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: true,
  // Every test signs users in from one IP address, and staging enforces Supabase Auth's per-IP
  // rate limits like production; more parallel workers would trip them.
  workers: process.env.CI ? 2 : 4,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `npm run build && npm run start -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    env: stagingServerEnv(staging, PORT, turnstileSiteKey),
    // Never reuse a server that may have been started with other (production) settings.
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
