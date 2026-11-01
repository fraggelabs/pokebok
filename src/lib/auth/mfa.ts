import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Two-step verification (TOTP: a 6-digit code from an authenticator app). A user who has turned
 * it on signs in with their password first (assurance level aal1) and must then enter a code
 * (aal2) before their own pages and data open up; the database enforces the same (RLS).
 */

/** True when the signed-in user has two-step verification on but hasn't entered a code yet. */
export async function needsSecondStep(supabase: Pick<SupabaseClient, "auth">): Promise<boolean> {
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return data?.nextLevel === "aal2" && data.currentLevel !== "aal2";
}

/** Where to enter the code, coming back to `next` afterwards. */
export function secondStepPath(next: string): string {
  return `/auth/mfa?next=${encodeURIComponent(next)}`;
}

/** A TOTP code as typed (spaces allowed), or null if it isn't six digits. */
export function readCode(raw: string): string | null {
  const code = raw.replace(/\s/g, "");
  return /^\d{6}$/.test(code) ? code : null;
}
