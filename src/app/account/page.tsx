import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { SettingForm, TextField } from "@/components/account/account-forms";
import { PageContainer } from "@/components/layout/page-intro";
import { MAX_DISPLAY_NAME_LENGTH, PASSWORD_RULES } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../auth/actions";
import { MfaSetup } from "@/components/account/mfa-setup";
import { changePassword, deleteAccount, turnOffMfa, updateDisplayName, updateEmail } from "./actions";
import { buttonClasses } from "@/components/ui/button";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

export default function AccountPage({ searchParams }: PageProps<"/account">) {
  return (
    <PageContainer>
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Account</h1>
      <Suspense
        fallback={<div className="mt-10 h-64 max-w-2xl animate-pulse rounded-xl bg-surface-sunken" />}
      >
        <AccountSettings searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

async function AccountSettings({ searchParams }: { searchParams: PageProps<"/account">["searchParams"] }) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) redirect("/auth/sign-in?next=/account");

  const [{ data: userData }, { data: profile }, { data: factors }, params] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("profiles").select("display_name").maybeSingle(),
    supabase.auth.mfa.listFactors(),
    searchParams,
  ]);
  const user = userData.user;
  const mfaOn = (factors?.totp.length ?? 0) > 0;
  // Changes that could hand over the account are confirmed with a fresh code from the
  // authenticator app when two-step verification is on, and with the current password otherwise.
  const codeField = mfaOn ? (
    <TextField name="code" label="Code from your authenticator app" autoComplete="one-time-code" />
  ) : (
    <TextField
      name="current_password"
      label="Current password"
      type="password"
      autoComplete="current-password"
    />
  );
  const captcha = !mfaOn;
  const pendingEmail = user?.new_email;

  return (
    <div className="mt-10 max-w-2xl space-y-6">
      {params.updated === "password" && (
        <p role="status" className="rounded-lg border border-border bg-surface px-4 py-3 text-sm">
          Your new password is saved.
        </p>
      )}
      {(params.mfa === "on" || params.mfa === "off") && (
        <p role="status" className="rounded-lg border border-border bg-surface px-4 py-3 text-sm">
          {params.mfa === "on"
            ? "Two-step verification is on. Next time you sign in, have your authenticator app ready."
            : "Two-step verification is off."}
        </p>
      )}

      <Section title="Profile">
        <SettingForm action={updateDisplayName} submitLabel="Save">
          <TextField
            name="display_name"
            label="Display name"
            autoComplete="nickname"
            defaultValue={profile?.display_name ?? ""}
            maxLength={MAX_DISPLAY_NAME_LENGTH}
            hint="Optional. Only you can see it for now."
          />
        </SettingForm>
      </Section>

      <Section title="Email">
        <p className="text-sm text-text-muted">
          Signed in as <strong className="text-text">{user?.email}</strong>
          {pendingEmail && <> · waiting for confirmation of {pendingEmail}</>}
        </p>
        <SettingForm action={updateEmail} submitLabel="Change email" captcha={captcha}>
          <TextField name="email" label="New email address" type="email" autoComplete="email" />
          {codeField}
        </SettingForm>
      </Section>

      <Section title="Password">
        <SettingForm action={changePassword} submitLabel="Change password" captcha={captcha}>
          <TextField
            name="password"
            label="New password"
            type="password"
            autoComplete="new-password"
            hint={PASSWORD_RULES}
          />
          <TextField name="confirm" label="Repeat new password" type="password" autoComplete="new-password" />
          {codeField}
        </SettingForm>
      </Section>

      <Section title="Two-step verification">
        {params.mfa === "admin" && (
          <p role="status" className="rounded-lg border border-border bg-surface-raised px-4 py-3 text-sm">
            The admin pages need two-step verification. Turn it on below to open them.
          </p>
        )}
        {mfaOn ? (
          <>
            <p className="text-sm text-text-muted">
              <strong className="text-text">On.</strong> Signing in asks for a code from your authenticator
              app as well as your password.
            </p>
            <SettingForm action={turnOffMfa} submitLabel="Turn off" danger>
              <TextField
                name="code"
                label="Code from your authenticator app"
                autoComplete="one-time-code"
                hint="To turn it off, confirm with a current code."
              />
            </SettingForm>
          </>
        ) : (
          <>
            <p className="text-sm text-text-muted">
              Protect your account with a code from an authenticator app on your phone, asked for every time
              you sign in. If you lose the phone, email us from your account&apos;s address and we&apos;ll
              help you back in.
            </p>
            <MfaSetup />
          </>
        )}
      </Section>

      <Section title="Your data">
        <p className="text-sm text-text-muted">
          Download everything we store about you: your account details, profile, collection and wishlist. Read
          our{" "}
          <Link href="/legal/privacy" className="link">
            Privacy Policy
          </Link>
          .
        </p>
        <a href="/account/export" download className={buttonClasses("secondary")}>
          Export my data (JSON)
        </a>
      </Section>

      <Section title="Sign out">
        <form action={signOut}>
          <button type="submit" className={buttonClasses("secondary")}>
            Sign out
          </button>
        </form>
      </Section>

      <Section title="Delete account">
        <p className="text-sm text-text-muted">
          Permanently deletes your account, profile, collection and wishlist. This cannot be undone. Consider
          exporting your data first.
        </p>
        <SettingForm action={deleteAccount} submitLabel="Delete my account" danger captcha={captcha}>
          <TextField name="confirm" label='Type "DELETE" to confirm' autoComplete="off" />
          {codeField}
        </SettingForm>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-xl border border-border bg-surface p-6">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}
