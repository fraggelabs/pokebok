import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

// Only personal routes need session refresh; public catalog pages stay static
// and skip the auth round trip. Server Functions on other routes must verify
// the user themselves (they do anyway: see lib/supabase/server.ts).
export const config = {
  matcher: ["/account/:path*", "/collection/:path*", "/auth/:path*", "/admin/:path*"],
};
