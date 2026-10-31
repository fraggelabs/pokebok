"use server";

import { redirect } from "next/navigation";
import type { FormState } from "@/app/auth/actions";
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
