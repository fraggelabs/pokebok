import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/supabase/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Personal, admin and auth pages have nothing to index.
      disallow: ["/account", "/collection", "/admin", "/auth", "/api"],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
