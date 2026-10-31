import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabasePublishableKey, supabaseUrl } from "./env";

/**
 * Supabase client acting as the signed-in user, for Server Components, Server
 * Functions and Route Handlers. Reading cookies makes the route dynamic, so use
 * `createPublicClient` for catalog data instead.
 *
 * Always verify the user with `supabase.auth.getClaims()` inside each Server
 * Function; never trust a user id sent by the client.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component, which cannot set cookies. The proxy
          // refreshes sessions on personal routes, so this is safe to ignore.
        }
      },
    },
  });
}
