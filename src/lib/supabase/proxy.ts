import { createServerClient } from "@supabase/ssr";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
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

/**
 * Where a signed-out visitor to a personal page goes instead, or null for any other path. Sending
 * them here, before the page starts, spares them a glimpse of its loading shell; the pages still
 * check for themselves. Exact paths only: /account/export answers 401, and /admin stays hidden.
 */
export function signInPathFor(pathname: string, search: string): string | null {
  if (pathname !== "/collection" && pathname !== "/account") return null;
  return `/auth/sign-in?next=${encodeURIComponent(pathname + search)}`;
}

/** Refreshes an expired auth token and passes it on to Server Components and the browser. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { pathname, search } = request.nextUrl;
  const redirectTo = (path: string) => {
    const redirect = NextResponse.redirect(new URL(path, request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  };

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
  const signInPath = signInPathFor(pathname, search);
  if (error && isRevokedSession(error)) {
    // Drop the dead session's cookies so the page treats the visitor as signed out.
    await supabase.auth.signOut({ scope: "local" });
    return signInPath ? redirectTo(signInPath) : response;
  }

  // Only a visitor known to have no session: when the Auth server can't be reached, the page decides.
  if (signInPath && error && isAuthSessionMissingError(error)) return redirectTo(signInPath);

  // Users with two-step verification on reach their pages only after entering a code. (The
  // database enforces the same; this sends them to the code form instead of an empty page.)
  if (data?.user && !pathname.startsWith("/auth/") && (await needsSecondStep(supabase))) {
    return redirectTo(secondStepPath(pathname + search));
  }

  return response;
}
