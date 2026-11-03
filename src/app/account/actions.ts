"use server";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { FormState } from "@/app/auth/actions";
import { needsSecondStep, readCode, secondStepPath } from "@/lib/auth/mfa";
import { readString, validateDisplayName, validateEmail, validatePassword } from "@/lib/auth/validation";
import { isCurrency } from "@/lib/prices/values";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl, supabasePublishableKey, supabaseUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/**
 * Every action re-checks the session on the server; the user id always comes from the verified
 * token. A user with two-step verification on must have entered a code in this session: the
 * proxy checks that for page visits, but actions check it themselves too, so no request can
 * change the account with a password-only session.
 */
async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/auth/sign-in?next=/account");
  if (await needsSecondStep(supabase)) redirect(secondStepPath("/account"));
  return { supabase, userId: data.claims.sub };
}

/**
 * For the changes that could hand the account to someone else (email, password, deleting it,
 * turning two-step verification off), a session left open on a shared screen is not enough:
 * users confirm with a fresh code from their authenticator app when two-step verification is
 * on, and with their current password otherwise. Returns an error message, or null.
 */
async function confirmIdentity(
  supabase: Awaited<ReturnType<typeof createClient>>,
  formData: FormData,
): Promise<string | null> {
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const factor = factors?.totp[0];
  if (factor) return checkFreshCode(supabase, factor.id, readString(formData, "code"));
  return checkCurrentPassword(supabase, formData);
}

/**
 * Checks the current password by signing in once more on a separate, throwaway client (the
 * user's own session and cookies are untouched), then ends that extra session right away.
 */
async function checkCurrentPassword(
  supabase: Awaited<ReturnType<typeof createClient>>,
  formData: FormData,
): Promise<string | null> {
  const password = readString(formData, "current_password");
  if (!password) return "Enter your current password.";
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email;
  if (!email) return "Something went wrong. Please sign in again.";

  const probe = createSupabaseClient(supabaseUrl(), supabasePublishableKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await probe.auth.signInWithPassword({
    email,
    password,
    options: { captchaToken: readString(formData, "captcha_token") || undefined },
  });
  if (error) {
    if (error.code === "invalid_credentials") return "That isn't your current password.";
    if (error.status === 429 || error.code?.startsWith("over_"))
      return "Too many attempts. Please wait a few minutes and try again.";
    if (error.code === "captcha_failed") return "The security check did not go through. Please try again.";
    return "Couldn't check your password. Please try again.";
  }
  await probe.auth.signOut({ scope: "local" });
  return null;
}

/** Checks a code from the user's authenticator app. Returns an error message, or null. */
async function checkFreshCode(
  supabase: Awaited<ReturnType<typeof createClient>>,
  factorId: string,
  raw: string,
): Promise<string | null> {
  const code = readCode(raw);
  if (!code) return "Enter the 6-digit code from your authenticator app.";
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (!error) return null;
  if (error.status === 429) return "Too many attempts. Please wait a few minutes and try again.";
  return "That code didn't work. Check that the time on your phone is right, then try a new code.";
}

export async function updateDisplayName(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId } = await requireUser();
  const name = readString(formData, "display_name").trim();
  const invalid = validateDisplayName(name);
  if (invalid) return { error: invalid };
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: name || null, updated_at: new Date().toISOString() })
    .eq("user_id", userId);
  return error ? { error: "Couldn't save your name. Please try again." } : { message: "Saved." };
}

export async function updateCurrency(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId } = await requireUser();
  const currency = readString(formData, "currency");
  if (!isCurrency(currency)) return { error: "Choose one of the currencies in the list." };
  const { error } = await supabase
    .from("profiles")
    .update({ currency, updated_at: new Date().toISOString() })
    .eq("user_id", userId);
  return error ? { error: "Couldn't save your currency. Please try again." } : { message: "Saved." };
}

export async function updateEmail(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const email = readString(formData, "email").trim();
  const invalid = validateEmail(email);
  if (invalid) return { error: invalid };
  const wrong = await confirmIdentity(supabase, formData);
  if (wrong) return { error: wrong };
  const { error } = await supabase.auth.updateUser(
    { email },
    { emailRedirectTo: `${siteUrl()}/auth/callback?next=/account` },
  );
  if (error) {
    if (error.code === "email_exists") return { error: "That email address is already in use." };
    return { error: "Couldn't change your email. Please try again later." };
  }
  return { message: `Check ${email} (and your current inbox) for a link to confirm the change.` };
}

export async function changePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const password = readString(formData, "password");
  const invalid = validatePassword(password);
  if (invalid) return { error: invalid };
  if (password !== readString(formData, "confirm")) return { error: "The passwords do not match." };
  const wrong = await confirmIdentity(supabase, formData);
  if (wrong) return { error: wrong };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password")
      return { error: "Choose a password different from your current one." };
    if (error.code === "reauthentication_needed")
      return { error: "For security, please sign out and in again, then change your password." };
    return { error: "Couldn't change your password. Please try again." };
  }
  return { message: "Your password has been changed." };
}

export async function deleteAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId } = await requireUser();
  if (readString(formData, "confirm") !== "DELETE") return { error: "Type DELETE to confirm." };
  const wrong = await confirmIdentity(supabase, formData);
  if (wrong) return { error: wrong };

  // Deleting the auth user cascades to profile, collection and wishlist (see migrations).
  const { error } = await createAdminClient().auth.admin.deleteUser(userId);
  if (error) return { error: "Couldn't delete your account. Please try again or contact us." };
  await supabase.auth.signOut();
  // A server redirect here (not a full page load): signing out re-renders the account page at once,
  // which would otherwise send the browser to the sign-in form first. The data is gone anyway.
  redirect("/?account=deleted");
}

export type MfaSetupState = { error?: string; factorId?: string; qrCode?: string; secret?: string };

/** Starts two-step verification: a new authenticator factor, shown as a QR code and a key. */
export async function startMfaSetup(): Promise<MfaSetupState> {
  const { supabase } = await requireUser();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  // One authenticator per account: a second one could be added by whoever has an open session
  // and would then outlive "turn off" on the owner's phone.
  if (factors?.totp.length) return { error: "Two-step verification is already on." };
  // An earlier setup that was never confirmed would block a new one with the same name.
  for (const factor of factors?.all ?? [])
    if (factor.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: factor.id });

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "Authenticator app",
  });
  if (error || !data) return { error: "Couldn't start the setup. Please try again." };
  return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

/** Confirms the setup with a code from the app; from then on sign-in asks for a code. */
export async function confirmMfaSetup(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const code = readCode(readString(formData, "code"));
  if (!code) return { error: "Enter the 6-digit code from your authenticator app." };
  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId: readString(formData, "factor_id"),
    code,
  });
  if (error)
    return {
      error: "That code didn't work. Check that the time on your phone is right, then try a new code.",
    };
  redirect("/account?mfa=on");
}

/** Turning it off takes a fresh code from the app, not just an open session. */
export async function turnOffMfa(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  if (!factors?.totp.length) redirect("/account?mfa=off");
  const wrong = await confirmIdentity(supabase, formData);
  if (wrong) return { error: wrong };
  for (const factor of factors.all) {
    const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
    if (error) return { error: "Couldn't turn it off. Please sign out and in again, then try once more." };
  }
  redirect("/account?mfa=off");
}
