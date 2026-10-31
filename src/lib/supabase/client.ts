import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { supabasePublishableKey, supabaseUrl } from "./env";

let client: ReturnType<typeof createBrowserClient<Database>> | undefined;

/**
 * Supabase client for Client Components (runs in the browser with the user's session cookie).
 * Row Level Security decides what it may read and write. One instance per page.
 */
export function createClient() {
  client ??= createBrowserClient<Database>(supabaseUrl(), supabasePublishableKey());
  return client;
}
