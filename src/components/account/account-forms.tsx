"use client";

import { useActionState, useId, type ReactNode } from "react";
import type { FormState } from "@/app/auth/actions";
import { Turnstile } from "@/components/auth/turnstile";
import { buttonClasses } from "@/components/ui/button";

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
  return (
    <form action={formAction} className="space-y-4">
      {children}
      {captcha && <Turnstile attempt={state} />}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending} className={buttonClasses(danger ? "danger" : "primary")}>
          {pending ? "Saving…" : submitLabel}
        </button>
        {state.message && (
          <p role="status" className="text-sm text-text-muted">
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
        className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface-raised px-3.5 py-2.5 text-base transition-colors outline-none hover:border-accent/60 focus:border-accent"
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-text-subtle">
          {hint}
        </p>
      )}
    </div>
  );
}
