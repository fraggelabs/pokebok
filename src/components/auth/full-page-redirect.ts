"use client";

import { useEffect } from "react";

/**
 * Follows a Server Function's `redirectTo` with a full page load. After the session changes
 * (signing in or out, the second step, deleting the account) the browser may hold pages it
 * prefetched under the old session; a client-side navigation could show one of them (on Vercel it
 * showed the sign-in form again right after a successful sign-in). A full load always renders with
 * the new session. Only paths the server chose are followed (they come from safeNextPath).
 */
export function useFullPageRedirect(redirectTo: string | undefined) {
  useEffect(() => {
    if (redirectTo?.startsWith("/") && !redirectTo.startsWith("//")) window.location.assign(redirectTo);
  }, [redirectTo]);
}
