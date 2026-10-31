import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseUrl } from "./env";

/**
 * Privileged client using the secret key. It bypasses Row Level Security, so use it only
 * for operations the user cannot do themselves (deleting their auth account), always after
 * verifying who the user is, and never with an id taken from client input.
 */
export function createAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("Missing environment variable SUPABASE_SECRET_KEY. See .env.example.");
  return createClient<Database>(supabaseUrl(), secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
