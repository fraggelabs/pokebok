import { createClient } from "@supabase/supabase-js";
import { supabasePublishableKey, supabaseUrl } from "./env";

/**
 * Anonymous client for public catalog data (cards, sets, illustrators). It
 * ignores cookies, so pages using it can stay statically rendered and cached.
 * Row Level Security limits it to publicly readable tables.
 */
export function createPublicClient() {
  return createClient(supabaseUrl(), supabasePublishableKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
