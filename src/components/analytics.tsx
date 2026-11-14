"use client";

import { Analytics } from "@vercel/analytics/next";
import { stripQuery } from "@/lib/analytics";

/**
 * Anonymous visitor counts with Vercel Web Analytics (decision 038): no cookies, nothing stored
 * in the browser, and Vercel counts a visitor by a hash that changes every day. What is sent is
 * limited in src/lib/analytics.ts.
 */
export function SiteAnalytics() {
  return <Analytics beforeSend={stripQuery} />;
}
