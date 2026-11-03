import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { needsSecondStep, secondStepPath } from "@/lib/auth/mfa";
import { supabasePublishableKey, supabaseUrl } from "./env";

/**
 * True when the Auth server rejected the session itself (signed out, revoked, user deleted), as
 * opposed to a network or server failure, which must not sign anyone out.
 */
export function isRevokedSession(error: { status?: number; code?: string }): boolean {
  if (error.status === 401 || error.status === 403) return true;
  return [
    "session_not_found",
    "session_expired",
    "user_not_found",
    "bad_jwt",
    "refresh_token_not_found",
  ].includes(error.code ?? "");
}

/** Refreshes an expired auth token and passes it on to Server Components and the browser. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // Nothing may run between createServerClient and this call, or users can be logged out at
  // random (Supabase guidance). getUser() asks the Auth server rather than checking the token
  // locally (getClaims), so a session that was signed out (or revoked) stops opening personal
  // pages at once, even if someone copied its cookies earlier. Only personal routes pay for the
  // round trip (see the matcher in src/proxy.ts).
  const { data, error } = await supabase.auth.getUser();
  if (error && isRevokedSession(error)) {
    // Drop the dead session's cookies so the page treats the visitor as signed out.
    await supabase.auth.signOut({ scope: "local" });
    return response;
  }

  // Users with two-step verification on reach their pages only after entering a code. (The
  // database enforces the same; this sends them to the code form instead of an empty page.)
  const { pathname, search } = request.nextUrl;
  if (data?.user && !pathname.startsWith("/auth/") && (await needsSecondStep(supabase))) {
    const redirect = NextResponse.redirect(new URL(secondStepPath(pathname + search), request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}
