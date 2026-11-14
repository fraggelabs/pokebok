import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security/headers";

const nextConfig: NextConfig = {
  cacheComponents: true,
  poweredByHeader: false,
  // Search has its own page; old ?q= searches on the homepage (or the former Explore page) go
  // there. Explore and the homepage were merged. The collection's separate list pages became one
  // page. Query strings carry over in every case.
  async redirects() {
    const hasQuery = [{ type: "query" as const, key: "q" }];
    return [
      { source: "/", has: hasQuery, destination: "/search", permanent: true },
      { source: "/explore", has: hasQuery, destination: "/search", permanent: true },
      { source: "/explore", destination: "/", permanent: true },
      { source: "/collection/album", destination: "/collection", permanent: true },
      { source: "/collection/wishlist", destination: "/collection?view=wishlist", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders({
          supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://invalid.supabase.co",
          isDev: process.env.NODE_ENV === "development",
        }),
      },
      {
        // Our own images (logo, theme art, set covers) rarely change: browsers keep them a day
        // and may show a stored copy for a week while checking for a new one in the background.
        // Files in public/ otherwise get "max-age=0", a round trip on every page view. A changed file
        // gets a new name (pokebok-mark-v2.svg), or browsers keep showing the stored copy.
        source: "/brand/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      {
        // Holo masks are fetched as a card's foil turns on: kept an hour, and for a day a stored
        // copy may show while the browser checks for a new one (a regenerated mask set reaches
        // everyone within a day, and its JSON and images never stay out of step for long).
        source: "/holo-masks/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" }],
      },
      {
        // Card images and set logos from TCGdex (the rewrite below): Vercel's CDN keeps each one
        // for 30 days, so TCGdex's server is asked once per image and region. Browsers follow
        // TCGdex's own header (a year: an image keeps its URL).
        source: "/card-images/:path*",
        headers: [
          { key: "x-vercel-enable-rewrite-caching", value: "1" },
          { key: "Vercel-CDN-Cache-Control", value: "public, max-age=2592000" },
        ],
      },
    ];
  },
  // Card images through our own domain (src/lib/catalog/images.ts, viaOurDomain).
  async rewrites() {
    return [{ source: "/card-images/:path*", destination: "https://assets.tcgdex.net/:path*" }];
  },
  partialPrefetching: true,
  // The build prerenders a few hundred pages against the free Supabase database, whose 3 s
  // statement timeout trips when every worker queries at once. Fewer workers (a laptop would
  // otherwise start one per core), fewer pages in flight, and a retry.
  experimental: {
    cpus: 4,
    staticGenerationMaxConcurrency: 4,
    staticGenerationRetryCount: 2,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
