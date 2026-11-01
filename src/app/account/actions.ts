"use server";

import { redirect } from "next/navigation";
import type { FormState } from "@/app/auth/actions";
import { readCode } from "@/lib/auth/mfa";
import { readString, validateDisplayName, validateEmail, validatePassword } from "@/lib/auth/validation";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/** Every action re-checks the session on the server; the user id always comes from the verified token. */
async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/auth/sign-in?next=/account");
  return { supabase, userId: data.claims.sub };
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

export async function updateEmail(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const email = readString(formData, "email").trim();
  const invalid = validateEmail(email);
  if (invalid) return { error: invalid };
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

  // Deleting the auth user cascades to profile, collection and wishlist (see migrations).
  const { error } = await createAdminClient().auth.admin.deleteUser(userId);
  if (error) return { error: "Couldn't delete your account. Please try again or contact us." };
  await supabase.auth.signOut();
  redirect("/?account=deleted");
}

export type MfaSetupState = { error?: string; factorId?: string; qrCode?: string; secret?: string };

/** Starts two-step verification: a new authenticator factor, shown as a QR code and a key. */
export async function startMfaSetup(): Promise<MfaSetupState> {
  const { supabase } = await requireUser();
  // An earlier setup that was never confirmed would block a new one with the same name.
  const { data: factors } = await supabase.auth.mfa.listFactors();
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

export async function turnOffMfa(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  if (readString(formData, "confirm") !== "OFF") return { error: "Type OFF to confirm." };
  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const factor of factors?.all ?? []) {
    const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
    if (error) return { error: "Couldn't turn it off. Please sign out and in again, then try once more." };
  }
  redirect("/account?mfa=off");
}
