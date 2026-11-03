import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, securityHeaders } from "./headers";

const supabaseUrl = "https://abc.supabase.co/";

describe("security headers", () => {
  it("only allows the site, Supabase, TCGdex images and the CAPTCHA provider", () => {
    const csp = contentSecurityPolicy({ supabaseUrl, isDev: false });
    expect(csp).toContain("connect-src 'self' https://abc.supabase.co;");
    expect(csp).toContain("img-src 'self' data: blob: https://assets.tcgdex.net");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
    expect(csp).not.toContain("unsafe-eval");
  });

  it("isolates the site's windows from other origins", () => {
    const headers = securityHeaders({ supabaseUrl, isDev: false });
    expect(headers).toContainEqual({ key: "Cross-Origin-Opener-Policy", value: "same-origin" });
  });

  it("relaxes only what development needs", () => {
    const csp = contentSecurityPolicy({ supabaseUrl, isDev: true });
    expect(csp).toContain("'unsafe-eval'");
    expect(csp).not.toContain("upgrade-insecure-requests");
    expect(securityHeaders({ supabaseUrl, isDev: true }).map((h) => h.key)).not.toContain(
      "Strict-Transport-Security",
    );
    expect(securityHeaders({ supabaseUrl, isDev: false }).map((h) => h.key)).toContain(
      "Strict-Transport-Security",
    );
  });
});
