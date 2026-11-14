"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

/**
 * Anonymous visitor counts with Vercel Web Analytics (decision 038): no cookies, and Vercel
 * counts a visitor by a hash that changes every day. Only the page's path is sent: query strings
 * are dropped, since some links carry one-time tokens (password reset, email change) and search
 * terms are the visitor's own.
 */
export function stripQuery(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url);
  url.search = "";
  url.hash = "";
  return { ...event, url: url.toString() };
}

export function SiteAnalytics() {
  return <Analytics beforeSend={stripQuery} />;
}
