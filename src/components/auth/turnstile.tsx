"use client";

import { useEffect, useRef } from "react";
import { TURNSTILE_ORIGIN } from "@/lib/security/headers";

/**
 * Cloudflare Turnstile CAPTCHA (free), shown only when NEXT_PUBLIC_TURNSTILE_SITE_KEY is set.
 * The widget writes its token into a hidden "captcha_token" field of the surrounding form; the
 * Server Function passes it to Supabase Auth, which verifies it with the secret key configured
 * in the Supabase dashboard. Tokens are single-use, so the widget resets after every attempt.
 */

type TurnstileApi = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC = `${TURNSTILE_ORIGIN}/turnstile/v0/api.js?render=explicit`;
let scriptPromise: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile")));
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("Could not load the security check"));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

/**
 * `attempt` changes after each submit, which resets the single-use token. `quiet` keeps the box
 * hidden unless Cloudflare needs the visitor to interact (used on the account page, where the
 * check only guards the password confirmation); the token is still produced and verified.
 */
export function Turnstile({ attempt, quiet = false }: { attempt: unknown; quiet?: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);

  useEffect(() => {
    if (!turnstileSiteKey) return;
    let cancelled = false;
    loadTurnstile()
      .then((api) => {
        if (cancelled || !container.current) return;
        widget.current = api.render(container.current, {
          sitekey: turnstileSiteKey,
          "response-field-name": "captcha_token",
          theme: document.documentElement.dataset.theme === "dark" ? "dark" : "light",
          size: "flexible",
          appearance: quiet ? "interaction-only" : "always",
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = null;
    };
  }, [quiet]);

  useEffect(() => {
    if (widget.current) window.turnstile?.reset(widget.current);
  }, [attempt]);

  if (!turnstileSiteKey) return null;
  return <div ref={container} data-captcha="" className={quiet ? undefined : "min-h-[65px]"} />;
}
