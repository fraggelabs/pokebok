/**
 * Security headers for every response (applied in next.config.ts).
 *
 * The CSP follows the Next.js "without nonces" guide: pages are prerendered (Partial
 * Prerendering), which nonces would rule out, so inline scripts stay allowed. The policy still
 * pins where the site may load images from and talk to, and forbids plugins, framing and
 * foreign form targets.
 */

export const TCGDEX_ASSETS = "https://assets.tcgdex.net";
export const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";

export function contentSecurityPolicy(options: { supabaseUrl: string; isDev: boolean }): string {
  const supabase = new URL(options.supabaseUrl).origin;
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      TURNSTILE_ORIGIN,
      ...(options.isDev ? ["'unsafe-eval'"] : []),
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", TCGDEX_ASSETS],
    "font-src": ["'self'"],
    "connect-src": ["'self'", supabase, ...(options.isDev ? ["ws:"] : [])],
    "frame-src": [TURNSTILE_ORIGIN],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  const policy = Object.entries(directives).map(([name, values]) => `${name} ${values.join(" ")}`);
  if (!options.isDev) policy.push("upgrade-insecure-requests");
  return policy.join("; ");
}

export function securityHeaders(options: { supabaseUrl: string; isDev: boolean }) {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(options) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
    },
    // Keeps other sites' windows out of this one's browsing context (site isolation against
    // Spectre-style leaks). Sign-in uses no popups, and the CAPTCHA runs in an iframe, so nothing
    // here needs a cross-origin window. (Cross-Origin-Embedder-Policy would block TCGdex images.)
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    ...(options.isDev
      ? []
      : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
  ];
}
