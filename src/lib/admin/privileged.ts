import "server-only";
import { requireAdmin } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The secret-key client for the admin area, which bypasses Row Level Security. This is the only way
 * admin code may get it: the role and two-step verification are checked first, every time. Semgrep
 * rejects createAdminClient() in the rest of the admin code (.semgrep.yml).
 */
export async function requireAdminClient() {
  await requireAdmin();
  return createAdminClient();
}
