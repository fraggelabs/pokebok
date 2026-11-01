import "server-only";
import { notFound, redirect } from "next/navigation";
import { needsSecondStep, secondStepPath } from "@/lib/auth/mfa";
import { createClient } from "@/lib/supabase/server";

/**
 * Admin access: app_metadata.role === "admin" in the verified token (only the secret key can set
 * app_metadata), signed in with two-step verification (assurance level aal2). Non-admins get a
 * 404 so the admin area does not reveal itself; an admin without two-step verification is sent
 * to set it up. The database enforces the same rule through RLS (is_admin()), so this check is a
 * second layer, not the only one.
 */
export async function requireAdmin() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as { app_metadata?: { role?: string }; aal?: string } | undefined;
  if (claims?.app_metadata?.role !== "admin") notFound();
  if (claims.aal !== "aal2")
    redirect((await needsSecondStep(supabase)) ? secondStepPath("/admin") : "/account?mfa=admin");
  return supabase;
}
