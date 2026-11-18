import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/supabase/env";

/**
 * Crawlers that gather content for AI training. They are also denied by name in a custom Vercel
 * firewall rule ("Deny AI training crawlers"; keep the two lists the same). AI search bots
 * (OAI-SearchBot, Claude-SearchBot, PerplexityBot and the user-triggered ChatGPT-User and
 * Claude-User) are allowed, so the site can be found and cited in AI answers. Google-Extended
 * and Applebot-Extended are not crawlers but tokens that only robots.txt controls (Google and
 * Apple still crawl for search). Search engines and link previews stay allowed.
 */
const AI_TRAINING_CRAWLERS = [
  "GPTBot",
  "ClaudeBot",
  "CCBot",
  "Google-Extended",
  "Applebot-Extended",
  "meta-externalagent",
  "Bytespider",
  "Amazonbot",
];

/**
 * Crawlers that walk all ~20,000 card pages and bring next to no visitors: SEO tools, which map
 * links for their customers, and meta-webindexer (Meta AI search). Each visit to a card page renders
 * it and stores it in Vercel's ISR cache and sends it through Vercel's origin, so one of them used
 * most of the free ISR-write and Fast Origin Transfer quotas (SERankingBacklinksBot: 60 % of all
 * requests, then meta-webindexer: 20.8k of 24.7k a day, November 2026). Meta's link previews
 * (facebookexternalhit) are another crawler and stay allowed. A Vercel firewall rule denies these
 * by name too ("Deny SEO and Meta AI crawlers"; keep the two lists the same).
 */
const COSTLY_CRAWLERS = [
  "SERankingBacklinksBot",
  "AhrefsBot",
  "SemrushBot",
  "MJ12bot",
  "DotBot",
  "BLEXBot",
  "DataForSeoBot",
  "Barkrowler",
  "serpstatbot",
  "meta-webindexer",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Personal, admin and auth pages have nothing to index.
        disallow: ["/account", "/collection", "/admin", "/auth", "/api"],
      },
      { userAgent: [...AI_TRAINING_CRAWLERS, ...COSTLY_CRAWLERS], disallow: "/" },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
