/**
 * Checks staging's Auth settings by behaviour (the API cannot read them): password rules, CAPTCHA
 * protection, email confirmation. Creates and deletes one throwaway user. Staging only.
 *
 *   node --import tsx scripts/staging/probe-auth.ts
 */
import { randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { requireStaging, TEST_CAPTCHA_TOKEN } from "../../tests/guard/staging-env";

async function main() {
  const staging = await requireStaging();
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(staging.url, staging.secretKey, options);
  const anon = () => createClient(staging.url, staging.publishableKey, options);
  const report = (name: string, ok: boolean, detail: string) =>
    console.log(`${ok ? "✓" : "✗"} ${name}: ${detail}`);

  const settings = (await (
    await fetch(`${staging.url}/auth/v1/settings`, { headers: { apikey: staging.publishableKey } })
  ).json()) as { mailer_autoconfirm?: boolean; disable_signup?: boolean };
  report(
    "Email confirmation required",
    settings.mailer_autoconfirm === false,
    `mailer_autoconfirm=${settings.mailer_autoconfirm}`,
  );

  const weak = await anon().auth.signUp({
    email: `probe-${randomUUID()}@example.com`,
    password: "alllowercase123",
    options: { captchaToken: TEST_CAPTCHA_TOKEN },
  });
  report(
    "Password rules (upper, lower, digit, symbol, 10+)",
    weak.error?.code === "weak_password",
    weak.error ? `${weak.error.code}` : "a weak password was accepted",
  );
  if (weak.data.user) await admin.auth.admin.deleteUser(weak.data.user.id);

  const email = `probe-${randomUUID()}@example.com`;
  const password = `${randomBytes(18).toString("base64url")}Aa1!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  try {
    const noToken = await anon().auth.signInWithPassword({ email, password });
    report(
      "CAPTCHA protection on",
      !!noToken.error && /captcha/i.test(`${noToken.error.code} ${noToken.error.message}`),
      noToken.error
        ? `without a token: ${noToken.error.code ?? noToken.error.message}`
        : "sign-in without a token succeeded",
    );
    const withToken = await anon().auth.signInWithPassword({
      email,
      password,
      options: { captchaToken: TEST_CAPTCHA_TOKEN },
    });
    report(
      "Test token accepted (Cloudflare test secret)",
      !withToken.error,
      withToken.error ? `${withToken.error.code ?? withToken.error.message}` : "ok",
    );
  } finally {
    await admin.auth.admin.deleteUser(data.user.id);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
