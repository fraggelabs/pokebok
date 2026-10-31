import "server-only";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Admin access: app_metadata.role === "admin" in the verified token (only the secret key can set
 * app_metadata). Non-admins get a 404 so the admin area does not reveal itself. The database
 * enforces the same rule through RLS (is_admin()), so this check is a second layer, not the only one.
 */
export async function requireAdmin() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const role = (data?.claims?.app_metadata as { role?: string } | undefined)?.role;
  if (role !== "admin") notFound();
  return supabase;
}
