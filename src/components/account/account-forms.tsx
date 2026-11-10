"use client";

import { useActionState, useEffect, useId, useRef, type ReactNode } from "react";
import type { FormState } from "@/app/auth/actions";
import { useFullPageRedirect } from "@/components/auth/full-page-redirect";
import { CaptchaNote, Turnstile, useCaptchaStatus } from "@/components/auth/turnstile";
import { buttonClasses } from "@/components/ui/button";
import { CURRENCIES } from "@/lib/prices/values";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

/** A small form card for one account setting, with inline success and error messages. */
export function SettingForm({
  action,
  submitLabel,
  children,
  danger = false,
  captcha = false,
}: {
  action: Action;
  submitLabel: string;
  children: ReactNode;
  danger?: boolean;
  /** Adds the CAPTCHA (when configured), for forms that check the password with Supabase Auth. */
  captcha?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  useFullPageRedirect(state.redirectTo);
  const [captchaStatus, setCaptchaStatus] = useCaptchaStatus(captcha);
  return (
    <form action={formAction} className="space-y-4">
      {children}
      {captcha && <Turnstile attempt={state} onStatus={setCaptchaStatus} />}
      <CaptchaNote status={captchaStatus} />
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={pending || !!state.redirectTo || captchaStatus !== "ready"}
          className={buttonClasses(danger ? "danger" : "primary")}
        >
          {pending ? "Saving…" : submitLabel}
        </button>
        {state.message && (
          <p
            role="status"
            className="rounded-corner bg-emerald-500/12 px-3 py-1 text-sm font-medium text-emerald-800 before:mr-1 before:content-['✓'] dark:text-emerald-200"
          >
            {state.message}
          </p>
        )}
        {state.error && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-300">
            {state.error}
          </p>
        )}
      </div>
    </form>
  );
}

export function TextField({
  name,
  label,
  type = "text",
  defaultValue,
  autoComplete,
  hint,
  maxLength,
}: {
  name: string;
  label: string;
  type?: "text" | "email" | "password";
  defaultValue?: string;
  autoComplete: string;
  hint?: string;
  maxLength?: number;
}) {
  // Several forms on one page share field names ("confirm"), so ids must be unique per instance.
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        defaultValue={defaultValue}
        autoComplete={autoComplete}
        maxLength={maxLength}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="mt-1.5 w-full rounded-corner border border-border-strong bg-surface-raised px-3.5 py-2.5 text-base transition-colors outline-none hover:border-accent/60 focus:border-focus"
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-text-subtle">
          {hint}
        </p>
      )}
    </div>
  );
}

/**
 * The currency for estimated card values. React resets a form after its action, which would put
 * the list back on the currency the page loaded with; the last choice is put back after a reset.
 */
export function CurrencyField({ defaultValue }: { defaultValue: string }) {
  const id = useId();
  const select = useRef<HTMLSelectElement>(null);
  const chosen = useRef(defaultValue);
  useEffect(() => {
    const form = select.current?.form;
    if (!form) return;
    // The reset event fires before the fields are reset, so restore on the next tick.
    const keep = () =>
      setTimeout(() => {
        if (select.current) select.current.value = chosen.current;
      });
    form.addEventListener("reset", keep);
    return () => form.removeEventListener("reset", keep);
  }, []);
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        Currency
      </label>
      <select
        ref={select}
        id={id}
        name="currency"
        defaultValue={defaultValue}
        onChange={(e) => (chosen.current = e.target.value)}
        className="mt-1.5 w-full rounded-corner border border-border-strong bg-surface-raised px-3.5 py-2.5 text-base transition-colors outline-none hover:border-accent/60 focus:border-focus"
      >
        {CURRENCIES.map((c) => (
          <option key={c.code} value={c.code}>
            {c.code}: {c.name}
          </option>
        ))}
      </select>
    </div>
  );
}
