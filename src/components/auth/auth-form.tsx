"use client";

import Link from "next/link";
import { useActionState, type ReactNode } from "react";
import type { FormState } from "@/app/auth/actions";
import { useFullPageRedirect } from "./full-page-redirect";
import { CaptchaNote, Turnstile, useCaptchaStatus } from "./turnstile";
import { buttonClasses } from "@/components/ui/button";

type Field = {
  name: string;
  label: string;
  type: "email" | "password" | "text";
  inputMode?: "numeric";
  autoComplete: string;
  hint?: string;
};

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  fields: Field[];
  submitLabel: string;
  pendingLabel: string;
  hidden?: Record<string, string>;
  /** Shown above the submit button, e.g. a terms checkbox. */
  extra?: ReactNode;
  defaultEmail?: string;
  /** Adds the CAPTCHA (when configured) to forms that Supabase protects with it. */
  captcha?: boolean;
};

export function AuthForm({
  action,
  fields,
  submitLabel,
  pendingLabel,
  hidden,
  extra,
  defaultEmail,
  captcha,
}: Props) {
  const [state, formAction, pending] = useActionState(action, { email: defaultEmail });
  useFullPageRedirect(state.redirectTo);
  const busy = pending || !!state.redirectTo;
  const [captchaStatus, setCaptchaStatus] = useCaptchaStatus(captcha);

  if (state.message) {
    return (
      <p
        role="status"
        className="rounded-corner border border-border bg-surface px-4 py-3 text-sm leading-relaxed"
      >
        {state.message}
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {hidden &&
        Object.entries(hidden).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
      {fields.map((field) => (
        <div key={field.name}>
          <label htmlFor={field.name} className="block text-sm font-medium">
            {field.label}
          </label>
          <input
            id={field.name}
            name={field.name}
            type={field.type}
            autoComplete={field.autoComplete}
            inputMode={field.inputMode}
            defaultValue={field.type === "email" ? state.email : undefined}
            required
            aria-describedby={field.hint ? `${field.name}-hint` : undefined}
            className="mt-1.5 w-full rounded-corner border border-border-strong bg-surface-raised px-3.5 py-2.5 text-base outline-none focus:border-focus"
          />
          {field.hint && (
            <p id={`${field.name}-hint`} className="mt-1.5 text-xs text-text-subtle">
              {field.hint}
            </p>
          )}
        </div>
      ))}
      {extra}
      {captcha && <Turnstile attempt={state} onStatus={setCaptchaStatus} />}
      <CaptchaNote status={captchaStatus} />
      {state.error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || captchaStatus !== "ready"}
        className={buttonClasses("primary", "md", "w-full")}
      >
        {busy ? pendingLabel : submitLabel}
      </button>
    </form>
  );
}

export function AuthShell({
  title,
  children,
  footer,
}: {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-sm px-4 pt-16 sm:pt-24">
      <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
      <div className="mt-8">{children}</div>
      {footer && <div className="mt-8 space-y-2 text-sm text-text-muted">{footer}</div>}
    </div>
  );
}

export function AuthLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="link">
      {children}
    </Link>
  );
}
