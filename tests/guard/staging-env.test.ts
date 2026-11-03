import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  assertStagingReachable,
  assertStagingUrl,
  PRODUCTION_PROJECT_REFS,
  STAGING_PROJECT_REFS,
  stagingEnv,
  StagingGuardError,
} from "./staging-env";

const STAGING = `https://${STAGING_PROJECT_REFS[0]}.supabase.co`;
const PRODUCTION = `https://${PRODUCTION_PROJECT_REFS[0]}.supabase.co`;
const ci = (overrides: Record<string, string | undefined> = {}) => ({
  CI: "true",
  STAGING_SUPABASE_URL: STAGING,
  STAGING_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  STAGING_SUPABASE_SECRET_KEY: "sb_secret_test",
  ...overrides,
});
const noFile = join(tmpdir(), "does-not-exist.env");

describe("assertStagingUrl", () => {
  it("accepts an approved staging project", () => {
    expect(assertStagingUrl(STAGING)).toBe(STAGING_PROJECT_REFS[0]);
    expect(assertStagingUrl(`${STAGING}/`)).toBe(STAGING_PROJECT_REFS[0]);
  });

  it.each([
    ["production", PRODUCTION],
    ["production with a path", `${PRODUCTION}/rest/v1`],
    ["an unknown project", "https://abcdefghijklmnopqrst.supabase.co"],
    ["plain http", STAGING.replace("https", "http")],
    ["a look-alike host", `https://${STAGING_PROJECT_REFS[0]}.supabase.co.evil.example`],
    ["a path", `${STAGING}/rest/v1`],
    ["credentials", `https://user:pass@${STAGING_PROJECT_REFS[0]}.supabase.co`],
    ["not a URL", "staging"],
    ["nothing", undefined],
  ])("rejects %s", (_name, url) => {
    expect(() => assertStagingUrl(url)).toThrow(StagingGuardError);
  });

  it("names production explicitly", () => {
    expect(() => assertStagingUrl(PRODUCTION)).toThrow(/PRODUCTION/);
  });
});

describe("stagingEnv", () => {
  it("reads CI variables", () => {
    expect(stagingEnv(ci(), noFile)).toMatchObject({ url: STAGING, ref: STAGING_PROJECT_REFS[0] });
  });

  it("ignores the app's own variables (which may point to production)", () => {
    const env = { ...ci({ STAGING_SUPABASE_URL: undefined }), NEXT_PUBLIC_SUPABASE_URL: STAGING };
    expect(() => stagingEnv(env, noFile)).toThrow(/URL is missing/);
  });

  it.each([
    ["the publishable key", { STAGING_SUPABASE_PUBLISHABLE_KEY: undefined }],
    ["the secret key", { STAGING_SUPABASE_SECRET_KEY: undefined }],
    ["a secret key of the wrong kind", { STAGING_SUPABASE_SECRET_KEY: "eyJhbGciOi.legacy" }],
    ["a production URL", { STAGING_SUPABASE_URL: PRODUCTION }],
  ])("stops without %s", (_name, overrides) => {
    expect(() => stagingEnv(ci(overrides), noFile)).toThrow(StagingGuardError);
  });

  it("reads .env.staging.local locally and never .env.local", () => {
    const dir = mkdtempSync(join(tmpdir(), "guard-"));
    const file = join(dir, ".env.staging.local");
    writeFileSync(
      file,
      `NEXT_PUBLIC_SUPABASE_URL=${STAGING}\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_x\nSUPABASE_SECRET_KEY=sb_secret_x\n`,
    );
    // A production value in the shell must not leak in.
    const shell = { NEXT_PUBLIC_SUPABASE_URL: PRODUCTION, SUPABASE_SECRET_KEY: "sb_secret_prod" };
    expect(stagingEnv(shell, file)).toMatchObject({ url: STAGING, secretKey: "sb_secret_x" });
  });

  it("stops locally when the staging file is missing", () => {
    expect(() => stagingEnv({ NEXT_PUBLIC_SUPABASE_URL: STAGING }, noFile)).toThrow(/URL is missing/);
  });
});

describe("assertStagingReachable", () => {
  const staging = stagingEnv(ci(), noFile);
  const respond = (...statuses: number[]) => {
    const fetchImpl = vi.fn();
    for (const status of statuses) fetchImpl.mockResolvedValueOnce(new Response(null, { status }));
    return fetchImpl as unknown as typeof fetch;
  };

  it("passes when staging accepts both keys", async () => {
    await expect(assertStagingReachable(staging, respond(200, 200))).resolves.toBeUndefined();
  });

  it("stops when the secret key belongs to another project", async () => {
    await expect(assertStagingReachable(staging, respond(200, 401))).rejects.toThrow(
      /secret key was rejected/,
    );
  });

  it("stops when the publishable key is wrong", async () => {
    await expect(assertStagingReachable(staging, respond(401))).rejects.toThrow(/publishable key/);
  });

  it("says so when staging is paused", async () => {
    await expect(assertStagingReachable(staging, respond(540))).rejects.toThrow(/paused/);
    const offline = vi.fn().mockRejectedValue(new TypeError("fetch failed")) as unknown as typeof fetch;
    await expect(assertStagingReachable(staging, offline)).rejects.toThrow(/paused/);
  });
});
