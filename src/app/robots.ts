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
 * SEO tools' crawlers, which map links for their customers and bring no visitors. Each visit to a
 * card page renders it and stores it in Vercel's ISR cache, so one of them walking all ~20,000
 * card pages used most of the free ISR-write quota (SERankingBacklinksBot: 60 % of all requests in
 * November 2026). They say they follow robots.txt; a Vercel firewall rule denies them by name too
 * ("Deny SEO crawlers"; keep the two lists the same).
 */
const SEO_CRAWLERS = [
  "SERankingBacklinksBot",
  "AhrefsBot",
  "SemrushBot",
  "MJ12bot",
  "DotBot",
  "BLEXBot",
  "DataForSeoBot",
  "Barkrowler",
  "serpstatbot",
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
      { userAgent: [...AI_TRAINING_CRAWLERS, ...SEO_CRAWLERS], disallow: "/" },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
