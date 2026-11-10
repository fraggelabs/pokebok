"use client";

/* eslint-disable @next/next/no-img-element -- the QR code is an SVG data URL from Supabase */
import { useActionState } from "react";
import { confirmMfaSetup, startMfaSetup, type MfaSetupState } from "@/app/account/actions";
import { buttonClasses } from "@/components/ui/button";
import { SettingForm, TextField } from "./account-forms";

/**
 * Turning on two-step verification: start (creates the authenticator factor), scan the QR code
 * or type the key into an authenticator app, then confirm with a code from the app.
 */
export function MfaSetup() {
  const [setup, start, starting] = useActionState<MfaSetupState>(startMfaSetup, {});

  if (!setup.factorId) {
    return (
      <form action={start} className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={starting} className={buttonClasses("primary")}>
          {starting ? "Starting…" : "Set up two-step verification"}
        </button>
        {setup.error && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-300">
            {setup.error}
          </p>
        )}
      </form>
    );
  }

  return (
    <div className="space-y-4">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-text-muted">
        <li>
          Open an authenticator app, such as Google Authenticator, Microsoft Authenticator or 1Password.
        </li>
        <li>Scan the QR code, or type in the key below.</li>
        <li>Enter the 6-digit code the app shows.</li>
      </ol>
      <img
        src={setup.qrCode}
        alt="QR code to add PokeBok to your authenticator app"
        width={176}
        height={176}
        className="rounded-corner bg-white p-2"
      />
      <p className="text-sm text-text-muted">
        Key: <code className="font-mono break-all text-text select-all">{setup.secret}</code>
      </p>
      <SettingForm action={confirmMfaSetup} submitLabel="Turn on">
        <input type="hidden" name="factor_id" value={setup.factorId} />
        <TextField name="code" label="Code from the app" autoComplete="one-time-code" />
      </SettingForm>
    </div>
  );
}
