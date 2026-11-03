import { randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { expect, type Locator, type Page } from "@playwright/test";
import { assertStagingUrl, TEST_CAPTCHA_TOKEN } from "../../tests/guard/staging-env";
import { totp } from "./totp";

/**
 * Throwaway, pre-confirmed users for end-to-end tests, created with the secret key so no
 * emails are sent. Each test deletes its user afterwards. Staging only: playwright.config.ts sets
 * the variables from the staging guard, and each client checks the project again.
 */
export function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret)
    throw new Error("E2E auth tests need NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY");
  assertStagingUrl(url);
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** A client with the publishable key (what a browser has), not signed in yet. */
export function publicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  assertStagingUrl(url);
  return createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Signs a user in directly through the API, as a script outside the site could. */
export async function apiSignIn(user: Pick<TestUser, "email" | "password">) {
  const client = publicClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: user.email,
    password: user.password,
    options: { captchaToken: TEST_CAPTCHA_TOKEN },
  });
  if (error) throw error;
  return { client, session: data.session };
}

/** totpSecret is set once the user has two-step verification on (see enrollTotp). */
export type TestUser = { id: string; email: string; password: string; totpSecret?: string };

export async function createTestUser(): Promise<TestUser> {
  const email = `e2e-${randomUUID()}@example.com`;
  // Random, plus one of each character kind the password rules ask for.
  const password = `${randomBytes(18).toString("base64url")}Aa1!`;
  const { data, error } = await admin().auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  return { id: data.user.id, email, password };
}

export async function deleteTestUser(user: TestUser | undefined) {
  if (user) await admin().auth.admin.deleteUser(user.id);
}

export async function userExists(id: string): Promise<boolean> {
  const { data } = await admin().auth.admin.getUserById(id);
  return !!data.user;
}

/** How many rows of the user's own data are left (profile, collection, wishlist). */
export async function userDataRows(id: string): Promise<number> {
  const db = admin();
  const counts = await Promise.all(
    (["profiles", "collection_items", "wishlist_items"] as const).map((table) =>
      db.from(table).select("user_id", { count: "exact", head: true }).eq("user_id", id),
    ),
  );
  return counts.reduce((sum, { count }) => sum + (count ?? 0), 0);
}

export async function setRole(user: TestUser, role: "admin") {
  const { error } = await admin().auth.admin.updateUserById(user.id, { app_metadata: { role } });
  if (error) throw error;
}

/** Turns on two-step verification for the user, as they would with an authenticator app. */
export async function enrollTotp(user: TestUser): Promise<void> {
  const { client } = await apiSignIn(user);
  const { data, error } = await client.auth.mfa.enroll({ factorType: "totp" });
  if (error) throw error;
  const verified = await client.auth.mfa.challengeAndVerify({
    factorId: data.id,
    code: totp(data.totp.secret),
  });
  if (verified.error) throw verified.error;
  user.totpSecret = data.totp.secret;
}

/**
 * Waits until the CAPTCHA widget in `scope` has put its token into the form (it does so on its own
 * with Cloudflare's test site key). Forms protected by CAPTCHA fail when sent without one.
 */
export async function captchaReady(scope: Page | Locator) {
  if (!process.env.E2E_TURNSTILE) return;
  await expect(scope.locator('input[name="captcha_token"]')).not.toHaveValue("", { timeout: 20_000 });
}

export async function signIn(page: Page, user: TestUser, next = "/collection") {
  await page.goto(`/auth/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await captchaReady(page);
  await page.getByRole("button", { name: "Sign in" }).click();
  if (user.totpSecret) {
    await page.waitForURL((url) => url.pathname === "/auth/mfa");
    await page.getByLabel("Code").fill(totp(user.totpSecret));
    await page.getByRole("button", { name: "Verify" }).click();
  }
  await page.waitForURL((url) => url.pathname === next.split("?")[0]);
}
