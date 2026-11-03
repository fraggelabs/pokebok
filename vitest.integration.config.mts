import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { stagingEnv } from "./tests/guard/staging-env";

// Integration tests create throwaway users and write data, so they run against the staging
// project only. The guard stops the run here (a missing, unknown or production project) and again
// in globalSetup (keys that staging itself does not accept); .env.local is never read.
const staging = stagingEnv();

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/integration/**/*.integration.test.ts"],
    environment: "node",
    globalSetup: ["tests/guard/vitest-global-setup.ts"],
    env: {
      NEXT_PUBLIC_SUPABASE_URL: staging.url,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: staging.publishableKey,
      SUPABASE_SECRET_KEY: staging.secretKey,
    },
    // The tests share two Supabase Auth rate limits; one file at a time stays well inside them.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
