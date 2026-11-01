import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { needsSecondStep, secondStepPath } from "@/lib/auth/mfa";
import { supabasePublishableKey, supabaseUrl } from "./env";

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

  // Nothing may run between createServerClient and getClaims, or users can be
  // logged out at random (Supabase guidance).
  const { data } = await supabase.auth.getClaims();

  // Users with two-step verification on reach their pages only after entering a code. (The
  // database enforces the same; this sends them to the code form instead of an empty page.)
  const { pathname, search } = request.nextUrl;
  if (data?.claims && !pathname.startsWith("/auth/") && (await needsSecondStep(supabase))) {
    const redirect = NextResponse.redirect(new URL(secondStepPath(pathname + search), request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}
