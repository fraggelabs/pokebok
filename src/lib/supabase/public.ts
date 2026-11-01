import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabasePublishableKey, supabaseUrl } from "./env";

/** Waits before each retry of a failed read (ms); its length is the number of retries. */
const RETRY_DELAYS = [400, 1200];

/**
 * fetch that retries reads the database could not answer in time. During a build hundreds of
 * pages query the free Supabase database at once, and its statement timeout (or connection
 * limit) then fails a few of them with 5xx even though each query is fast on its own.
 * The public client only reads, so a retry is always safe.
 */
async function fetchWithRetry(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const last = attempt >= RETRY_DELAYS.length;
    try {
      const response = await fetch(input, init);
      if (response.status < 500 || last) return response;
    } catch (error) {
      if (last) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS[attempt]));
  }
}

/**
 * Anonymous client for public catalog data (cards, sets, illustrators). It
 * ignores cookies, so pages using it can stay statically rendered and cached.
 * Row Level Security limits it to publicly readable tables.
 */
export function createPublicClient() {
  return createClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: fetchWithRetry },
  });
}
