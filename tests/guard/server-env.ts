import { readFileSync } from "node:fs";
import type { StagingEnv } from "./staging-env";

/**
 * Cloudflare's public test site key that always passes. With CAPTCHA protection on in staging (and
 * Cloudflare's matching test secret there), the widget hands out a dummy token Supabase accepts.
 */
export const TURNSTILE_TEST_SITE_KEY = "1x00000000000000000000AA";

/**
 * Environment for a local production build of the site wired to staging (Playwright's web server,
 * the ZAP scan). Every variable the app knows (.env.example) is set explicitly: Next.js never
 * overrides a variable that is already set, so nothing from .env.local (production) can reach the
 * build or the server.
 */
export function stagingServerEnv(
  staging: StagingEnv,
  port: number,
  turnstileSiteKey: string,
): Record<string, string> {
  const names = readFileSync(".env.example", "utf8")
    .split("\n")
    .map((line) => /^([A-Z0-9_]+)=/.exec(line)?.[1])
    .filter((name): name is string => !!name);
  return {
    ...Object.fromEntries(names.map((name) => [name, ""])),
    NEXT_PUBLIC_SUPABASE_URL: staging.url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: staging.publishableKey,
    SUPABASE_SECRET_KEY: staging.secretKey,
    NEXT_PUBLIC_SITE_URL: `http://localhost:${port}`,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: turnstileSiteKey,
    NEXT_PUBLIC_CONTACT_EMAIL: "privacy@example.com",
    NEXT_PUBLIC_OPERATOR_NAME: "PokeBok staging",
    CRON_SECRET: `test-${crypto.randomUUID()}`,
  };
}
