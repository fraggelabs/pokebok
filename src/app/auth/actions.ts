"use server";

import { redirect } from "next/navigation";
import { needsSecondStep, readCode, secondStepPath } from "@/lib/auth/mfa";
import { readString, safeNextPath, validateEmail, validatePassword } from "@/lib/auth/validation";
import { siteUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/**
 * redirectTo: where the browser goes next, by a full page load (see useFullPageRedirect). Used when
 * the session changes (sign-in, second step, password reset): a client-side navigation could show
 * a page the browser prefetched with the old session, e.g. the sign-in form again.
 */
export type FormState = { error?: string; message?: string; email?: string; redirectTo?: string };

function authErrorMessage(error: { code?: string; status?: number; message: string }): string {
  if (
    error.status === 429 ||
    error.code === "over_request_rate_limit" ||
    error.code === "over_email_send_rate_limit"
  )
    return "Too many attempts. Please wait a few minutes and try again.";
  if (error.code === "captcha_failed") return "The security check did not go through. Please try again.";
  if (error.code === "weak_password") return "Please choose a stronger password.";
  if (error.code === "same_password") return "Your new password must be different from the current one.";
  return "Something went wrong. Please try again.";
}

/** Token from the Turnstile widget; Supabase verifies it when CAPTCHA protection is enabled. */
function captchaToken(formData: FormData): string | undefined {
  return readString(formData, "captcha_token") || undefined;
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = readString(formData, "email").trim();
  const password = readString(formData, "password");
  const invalid = validateEmail(email) ?? (password ? null : "Enter your password.");
  if (invalid) return { error: invalid, email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
    options: { captchaToken: captchaToken(formData) },
  });
  if (error) {
    if (error.code === "email_not_confirmed")
      return { error: "Please confirm your email address first. Check your inbox for the link.", email };
    // One message for unknown email and wrong password, so accounts cannot be enumerated.
    if (error.code === "invalid_credentials") return { error: "Incorrect email or password.", email };
    return { error: authErrorMessage(error), email };
  }
  const next = safeNextPath(readString(formData, "next"));
  return { redirectTo: (await needsSecondStep(supabase)) ? secondStepPath(next) : next };
}

/** Second sign-in step for users with two-step verification: the code from their app. */
export async function verifySecondStep(_prev: FormState, formData: FormData): Promise<FormState> {
  const code = readCode(readString(formData, "code"));
  if (!code) return { error: "Enter the 6-digit code from your authenticator app." };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) redirect("/auth/sign-in");
  const next = safeNextPath(readString(formData, "next"));
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const factor = factors?.totp[0];
  if (!factor) return { redirectTo: next };

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error) {
    if (error.status === 429) return { error: "Too many attempts. Please wait a few minutes and try again." };
    return {
      error: "That code didn't work. Check that the time on your phone is right, then try a new code.",
    };
  }
  return { redirectTo: next };
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = readString(formData, "email").trim();
  const password = readString(formData, "password");
  const invalid = validateEmail(email) ?? validatePassword(password);
  if (invalid) return { error: invalid, email };
  if (readString(formData, "terms") !== "on")
    return { error: "Please accept the Terms and Privacy Policy to create an account.", email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${siteUrl()}/auth/callback?next=/collection`,
      captchaToken: captchaToken(formData),
    },
  });
  if (error) return { error: authErrorMessage(error), email };
  // Same response whether or not the address already has an account (no enumeration).
  return {
    message: `We sent a confirmation link to ${email}. Open it to activate your account.`,
    email,
  };
}

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = readString(formData, "email").trim();
  const invalid = validateEmail(email);
  if (invalid) return { error: invalid, email };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl()}/auth/callback?next=/auth/update-password`,
    captchaToken: captchaToken(formData),
  });
  if (error && (error.status === 429 || error.code?.startsWith("over_") || error.code === "captcha_failed"))
    return { error: authErrorMessage(error), email };
  return { message: `If an account exists for ${email}, we sent a link to reset the password.`, email };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const password = readString(formData, "password");
  const invalid = validatePassword(password);
  if (invalid) return { error: invalid };
  if (password !== readString(formData, "confirm")) return { error: "The passwords do not match." };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return { error: "Your reset link has expired. Please request a new one." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: authErrorMessage(error) };
  return { redirectTo: "/account?updated=password" };
}

/** Ends the session everywhere. The SignOutButton then loads the homepage in full (no cached pages). */
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
}
