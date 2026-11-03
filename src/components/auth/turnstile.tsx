"use client";

import { useEffect, useRef, useState } from "react";
import { TURNSTILE_ORIGIN } from "@/lib/security/headers";

/**
 * Cloudflare Turnstile CAPTCHA (free), active only when NEXT_PUBLIC_TURNSTILE_SITE_KEY is set.
 * The widget writes its token into a hidden "captcha_token" field of the surrounding form; the
 * Server Function passes it to Supabase Auth, which verifies it with the secret key configured
 * in the Supabase dashboard. Tokens are single-use, so the widget resets after every attempt.
 * The box stays hidden ("interaction-only") unless Cloudflare needs the visitor to click; the
 * checks behind it run either way. An empty box takes no space in the forms.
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

/** "checking" until the widget has a token; forms keep their submit button disabled until "ready". */
export type CaptchaStatus = "checking" | "ready" | "failed";

/** The form's CAPTCHA status: "ready" straight away when the form has none or none is configured. */
export function useCaptchaStatus(enabled: boolean | undefined) {
  return useState<CaptchaStatus>(enabled && turnstileSiteKey ? "checking" : "ready");
}

/** Explains a failed check, since the box itself is usually hidden. */
export function CaptchaNote({ status }: { status: CaptchaStatus }) {
  if (status !== "failed") return null;
  return (
    <p role="alert" className="text-sm text-red-700 dark:text-red-300">
      The security check could not run. Turn off any blocker for this site, or try another browser, then
      reload the page.
    </p>
  );
}

/** `attempt` changes after each submit, which resets the single-use token. */
export function Turnstile({
  attempt,
  onStatus,
}: {
  attempt: unknown;
  onStatus: (status: CaptchaStatus) => void;
}) {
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
          appearance: "interaction-only",
          callback: () => onStatus("ready"),
          "expired-callback": () => onStatus("checking"),
          "error-callback": () => onStatus("failed"),
          "unsupported-callback": () => onStatus("failed"),
        });
      })
      .catch(() => {
        if (!cancelled) onStatus("failed");
      });
    return () => {
      cancelled = true;
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = null;
    };
  }, [onStatus]);

  useEffect(() => {
    if (!widget.current) return;
    onStatus("checking");
    window.turnstile?.reset(widget.current);
  }, [attempt, onStatus]);

  if (!turnstileSiteKey) return null;
  return <div ref={container} data-captcha="" />;
}
