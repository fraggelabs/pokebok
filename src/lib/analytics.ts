/**
 * What Vercel Web Analytics may send (decision 038). Its script (va.vercel-scripts.com/v1/script.js,
 * served from our domain) sends the page's URL, the route, and on a visit's first page the
 * referring page's URL; Vercel itself sees the request's IP address and browser, which it turns
 * into country, device and a daily-changing visitor hash.
 */
import type { BeforeSendEvent } from "@vercel/analytics/next";

/**
 * Only the page's path is sent: query strings and fragments are dropped, since some links carry
 * one-time tokens (password reset, email change) and search terms are the visitor's own.
 */
export function stripQuery(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url);
  url.search = "";
  url.hash = "";
  return { ...event, url: url.toString() };
}

/**
 * The referring page is cut down to its origin ("https://www.reddit.com/") before the analytics
 * script reads document.referrer. Browsers usually send only the origin across sites already, but
 * a site may choose to send its full URL, query string and all. Runs as an inline <head> script,
 * before the analytics script loads; nothing else on the site reads the referrer.
 */
export const referrerOriginScript = `(function(){try{var r=document.referrer;if(!r)return;var o=new URL(r).origin+"/";if(o!==r)Object.defineProperty(document,"referrer",{value:o,configurable:true})}catch(e){}})();`;
