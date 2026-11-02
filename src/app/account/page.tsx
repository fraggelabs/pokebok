import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { CurrencyField, SettingForm, TextField } from "@/components/account/account-forms";
import { MfaSetup } from "@/components/account/mfa-setup";
import { PageContainer } from "@/components/layout/page-intro";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { MAX_DISPLAY_NAME_LENGTH, PASSWORD_RULES } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../auth/actions";
import {
  changePassword,
  deleteAccount,
  turnOffMfa,
  updateCurrency,
  updateDisplayName,
  updateEmail,
} from "./actions";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

export default function AccountPage({ searchParams }: PageProps<"/account">) {
  return (
    <PageContainer>
      <Suspense fallback={<div className="h-56 animate-pulse rounded-[2rem] bg-surface-sunken" />}>
        <AccountSettings searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

/**
 * The account page: a small stage with who is signed in and the security status, then one
 * full-width panel per setting (profile and two-step verification first, deleting the account
 * last), each with its explanation on the left and its form on the right on wide screens.
 */
async function AccountSettings({ searchParams }: { searchParams: PageProps<"/account">["searchParams"] }) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) redirect("/auth/sign-in?next=/account");

  const [{ data: userData }, { data: profile }, { data: factors }, params] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("profiles").select("display_name, currency").maybeSingle(),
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
  const notice =
    params.updated === "password"
      ? "Your new password is saved."
      : params.mfa === "on"
        ? "Two-step verification is on. Next time you sign in, have your authenticator app ready."
        : params.mfa === "off"
          ? "Two-step verification is off."
          : null;

  return (
    <div className="grid grid-cols-1 gap-6">
      <section
        aria-labelledby="account-title"
        className="noise relative overflow-hidden rounded-[2rem] border border-[var(--stage-edge)] text-[var(--stage-text)] shadow-stage"
        style={{
          background:
            "radial-gradient(50% 100% at 90% 10%, var(--stage-glow-2), transparent 70%), radial-gradient(40% 80% at 70% 120%, var(--stage-glow), transparent 72%), var(--stage-base)",
        }}
      >
        <div className="flex flex-wrap items-end justify-between gap-6 px-6 py-8 sm:px-10 sm:py-10">
          <div className="min-w-0">
            <h1
              id="account-title"
              className="font-display text-4xl leading-none font-extrabold tracking-[-0.03em] sm:text-5xl"
            >
              {profile?.display_name ? `Hi, ${profile.display_name}` : "Your account"}
            </h1>
            <p className="mt-4 truncate opacity-80">
              Signed in as <strong className="font-semibold">{user?.email}</strong>
            </p>
            <p className="mt-3">
              <span
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-medium ${
                  mfaOn
                    ? "border-emerald-600/30 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
                    : "border-panel-edge bg-panel/60"
                }`}
              >
                <span
                  aria-hidden
                  className={`size-2 rounded-full ${mfaOn ? "bg-emerald-500" : "bg-text-subtle"}`}
                />
                Two-step verification {mfaOn ? "on" : "off"}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/collection" variant="primary">
              Your collection
            </ButtonLink>
            <form action={signOut}>
              <button type="submit" className={buttonClasses("secondary")}>
                Sign out
              </button>
            </form>
          </div>
        </div>
      </section>

      {notice && (
        <p
          role="status"
          className="rounded-2xl border border-panel-edge bg-panel px-5 py-3 text-sm shadow-panel"
        >
          {notice}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6">
        <Section
          title="Profile"
          tone="var(--stage-glow-2)"
          intro="The name we greet you with. It's optional, and only you can see it for now."
        >
          <SettingForm action={updateDisplayName} submitLabel="Save">
            <TextField
              name="display_name"
              label="Display name"
              autoComplete="nickname"
              defaultValue={profile?.display_name ?? ""}
              maxLength={MAX_DISPLAY_NAME_LENGTH}
            />
          </SettingForm>
        </Section>

        <Section
          title="Currency"
          tone="color-mix(in srgb, #ffcb45 18%, transparent)"
          intro="Estimated card values are shown in this currency, converted from Cardmarket's euro prices with the European Central Bank's daily rates."
        >
          <SettingForm action={updateCurrency} submitLabel="Save">
            <CurrencyField defaultValue={profile?.currency ?? "EUR"} />
          </SettingForm>
        </Section>

        <Section
          title="Two-step verification"
          tone="color-mix(in srgb, #2dd4bf 20%, transparent)"
          intro={
            mfaOn
              ? "On. Signing in asks for a code from your authenticator app as well as your password."
              : "Protect your account with a code from an authenticator app on your phone, asked for every time you sign in. If you lose the phone, email us from your account's address and we'll help you back in."
          }
        >
          {params.mfa === "admin" && (
            <p
              role="status"
              className="rounded-xl border border-border-strong bg-surface-raised px-4 py-3 text-sm"
            >
              The admin pages need two-step verification. Turn it on below to open them.
            </p>
          )}
          {mfaOn ? (
            <SettingForm action={turnOffMfa} submitLabel="Turn off" danger>
              <TextField
                name="code"
                label="Code from your authenticator app"
                autoComplete="one-time-code"
                hint="To turn it off, confirm with a current code."
              />
            </SettingForm>
          ) : (
            <MfaSetup />
          )}
        </Section>

        <Section
          title="Email"
          intro={
            pendingEmail
              ? `Waiting for you to confirm ${pendingEmail}: check both inboxes for the link.`
              : "We send sign-in links and account messages here. You'll confirm the new address by email."
          }
        >
          <SettingForm action={updateEmail} submitLabel="Change email" captcha={captcha}>
            <TextField name="email" label="New email address" type="email" autoComplete="email" />
            {codeField}
          </SettingForm>
        </Section>

        <Section
          title="Password"
          intro="Choose one you don't use anywhere else. You stay signed in on this device after changing it."
        >
          <SettingForm action={changePassword} submitLabel="Change password" captcha={captcha}>
            <TextField
              name="password"
              label="New password"
              type="password"
              autoComplete="new-password"
              hint={PASSWORD_RULES}
            />
            <TextField
              name="confirm"
              label="Repeat new password"
              type="password"
              autoComplete="new-password"
            />
            {codeField}
          </SettingForm>
        </Section>

        <Section
          title="Your data"
          tone="var(--stage-glow)"
          intro="Download everything we store about you: your account details, profile, collection and wishlist."
        >
          <div className="flex flex-wrap items-center gap-4">
            <a href="/account/export" download className={buttonClasses("secondary")}>
              Export my data (JSON)
            </a>
            <Link href="/legal/privacy" className="text-sm link">
              Privacy Policy
            </Link>
          </div>
        </Section>

        <Section
          title="Delete account"
          tone="color-mix(in srgb, #fb7185 18%, transparent)"
          intro="Permanently deletes your account, profile, collection and wishlist. This cannot be undone. Consider exporting your data first."
        >
          <SettingForm action={deleteAccount} submitLabel="Delete my account" danger captcha={captcha}>
            <TextField name="confirm" label='Type "DELETE" to confirm' autoComplete="off" />
            {codeField}
          </SettingForm>
        </Section>
      </div>
    </div>
  );
}

function Section({
  title,
  intro,
  tone,
  children,
}: {
  title: string;
  intro?: string;
  tone?: string;
  children: ReactNode;
}) {
  const id = `account-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <Panel
      aria-labelledby={id}
      tone={tone}
      className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-10"
    >
      <div>
        <h2 id={id} className="font-display text-2xl font-extrabold tracking-tight">
          {title}
        </h2>
        {intro && <p className="mt-2 max-w-prose text-sm leading-relaxed text-text-muted">{intro}</p>}
      </div>
      <div className="max-w-lg min-w-0 space-y-5">{children}</div>
    </Panel>
  );
}
