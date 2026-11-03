/**
 * Fail-closed guard for every test that talks to a database (integration tests, Playwright,
 * security scans and staging seed scripts). They may only ever reach an approved staging project,
 * never production, whatever the shell or `.env.local` contains.
 *
 * Where the values come from:
 *   - CI: STAGING_SUPABASE_URL, STAGING_SUPABASE_PUBLISHABLE_KEY, STAGING_SUPABASE_SECRET_KEY
 *     (GitHub secrets that only the staging workflow receives).
 *   - Locally: `.env.staging.local` (same variable names as the app; see .env.example).
 * `.env.local` (production) is never read. A missing, unknown or production value stops the run
 * before any test starts; nothing is silently skipped.
 */
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

/** Production: tests must never touch it. */
export const PRODUCTION_PROJECT_REFS: readonly string[] = ["kctazhuvgrnsmwtqopfd"];
/** The only projects tests may use (Supabase project "pokebok-staging"). */
export const STAGING_PROJECT_REFS: readonly string[] = ["cgccknslgivfghkdohuj"];

export const STAGING_ENV_FILE = ".env.staging.local";

/**
 * Captcha token for sign-ins made directly by tests (outside a browser). Staging runs CAPTCHA
 * protection with Cloudflare's always-passing test secret, which accepts any token; without one,
 * Supabase refuses the sign-in. Ignored when CAPTCHA protection is off.
 */
export const TEST_CAPTCHA_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";

export type StagingEnv = { url: string; publishableKey: string; secretKey: string; ref: string };

export class StagingGuardError extends Error {
  constructor(message: string) {
    super(`Staging guard: ${message} No test was run.`);
    this.name = "StagingGuardError";
  }
}

/** Returns the project ref of an approved staging URL, or throws. */
export function assertStagingUrl(raw: string | undefined): string {
  if (!raw) throw new StagingGuardError("the Supabase URL is missing.");
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new StagingGuardError("the Supabase URL is not a valid URL.");
  }
  const match = /^([a-z0-9]{20})\.supabase\.co$/.exec(url.hostname);
  const ref = match?.[1];
  if (ref && PRODUCTION_PROJECT_REFS.includes(ref))
    throw new StagingGuardError("the Supabase URL points to PRODUCTION.");
  if (url.protocol !== "https:" || !ref || !STAGING_PROJECT_REFS.includes(ref))
    throw new StagingGuardError(`${url.host} is not an approved staging project (STAGING_PROJECT_REFS).`);
  if (url.pathname !== "/" || url.search || url.username || url.password)
    throw new StagingGuardError("the Supabase URL must be the bare project URL.");
  return ref;
}

type Source = Record<string, string | undefined>;

/** Reads the staging values from CI variables or `.env.staging.local`; never from `.env.local`. */
export function readStagingSource(
  env: Source = process.env,
  file = STAGING_ENV_FILE,
): { url?: string; publishableKey?: string; secretKey?: string } {
  if (env.STAGING_SUPABASE_URL || env.CI)
    return {
      url: env.STAGING_SUPABASE_URL,
      publishableKey: env.STAGING_SUPABASE_PUBLISHABLE_KEY,
      secretKey: env.STAGING_SUPABASE_SECRET_KEY,
    };
  if (!existsSync(file)) return {};
  const values = parseEnv(readFileSync(file, "utf8"));
  return {
    url: values.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: values.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    secretKey: values.SUPABASE_SECRET_KEY,
  };
}

/** Synchronous checks: every value present and the URL an approved staging project. */
export function stagingEnv(env: Source = process.env, file = STAGING_ENV_FILE): StagingEnv {
  const source = readStagingSource(env, file);
  const ref = assertStagingUrl(source.url);
  if (!source.publishableKey) throw new StagingGuardError("the staging publishable key is missing.");
  if (!source.secretKey) throw new StagingGuardError("the staging secret key is missing.");
  if (!source.secretKey.startsWith("sb_secret_"))
    throw new StagingGuardError("the staging secret key is not a Supabase secret key (sb_secret_…).");
  if (source.secretKey === source.publishableKey)
    throw new StagingGuardError("the secret key equals the publishable key.");
  return {
    url: source.url!.replace(/\/$/, ""),
    publishableKey: source.publishableKey,
    secretKey: source.secretKey,
    ref,
  };
}

/**
 * Asynchronous checks against the staging project itself: both keys must be accepted by the
 * staging URL. A key from another project (production) is rejected there with 401, which stops
 * the run. A paused staging project fails here too, with a message saying so.
 */
export async function assertStagingReachable(
  staging: StagingEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const request = async (path: string, key: string) => {
    try {
      return await fetchImpl(`${staging.url}${path}`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new StagingGuardError(
        `staging project ${staging.ref} did not answer. It may be paused: restore it in the Supabase dashboard (see docs/security.md).`,
      );
    }
  };

  const settings = await request("/auth/v1/settings", staging.publishableKey);
  if (settings.status === 540 || settings.status === 503)
    throw new StagingGuardError(
      `staging project ${staging.ref} is paused. Restore it (see docs/security.md).`,
    );
  if (!settings.ok)
    throw new StagingGuardError(`the publishable key was rejected by staging (HTTP ${settings.status}).`);

  const users = await request("/auth/v1/admin/users?per_page=1", staging.secretKey);
  if (!users.ok)
    throw new StagingGuardError(
      `the secret key was rejected by staging (HTTP ${users.status}); it does not belong to project ${staging.ref}.`,
    );
}

/** Both checks; what test setups call before anything else. */
export async function requireStaging(env: Source = process.env): Promise<StagingEnv> {
  const staging = stagingEnv(env);
  await assertStagingReachable(staging);
  return staging;
}
