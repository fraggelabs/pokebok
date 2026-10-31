import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { SettingForm, TextField } from "@/components/account/account-forms";
import { PageContainer } from "@/components/layout/page-intro";
import { MAX_DISPLAY_NAME_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../auth/actions";
import { changePassword, deleteAccount, updateDisplayName, updateEmail } from "./actions";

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

  const [{ data: userData }, { data: profile }, params] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("profiles").select("display_name").maybeSingle(),
    searchParams,
  ]);
  const user = userData.user;
  const pendingEmail = user?.new_email;

  return (
    <div className="mt-10 max-w-2xl space-y-6">
      {params.updated === "password" && (
        <p role="status" className="rounded-lg border border-border bg-surface px-4 py-3 text-sm">
          Your new password is saved.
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
        <SettingForm action={updateEmail} submitLabel="Change email">
          <TextField name="email" label="New email address" type="email" autoComplete="email" />
        </SettingForm>
      </Section>

      <Section title="Password">
        <SettingForm action={changePassword} submitLabel="Change password">
          <TextField
            name="password"
            label="New password"
            type="password"
            autoComplete="new-password"
            hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          />
          <TextField name="confirm" label="Repeat new password" type="password" autoComplete="new-password" />
        </SettingForm>
      </Section>

      <Section title="Your data">
        <p className="text-sm text-text-muted">
          Download everything we store about you: your account details, profile, collection and wishlist. Read
          our{" "}
          <Link href="/legal/privacy" className="underline underline-offset-4">
            Privacy Policy
          </Link>
          .
        </p>
        <a
          href="/account/export"
          download
          className="inline-block rounded-full border border-border-strong px-5 py-2 text-sm font-medium hover:bg-surface-sunken"
        >
          Export my data (JSON)
        </a>
      </Section>

      <Section title="Sign out">
        <form action={signOut}>
          <button
            type="submit"
            className="rounded-full border border-border-strong px-5 py-2 text-sm font-medium hover:bg-surface-sunken"
          >
            Sign out
          </button>
        </form>
      </Section>

      <Section title="Delete account">
        <p className="text-sm text-text-muted">
          Permanently deletes your account, profile, collection and wishlist. This cannot be undone. Consider
          exporting your data first.
        </p>
        <SettingForm action={deleteAccount} submitLabel="Delete my account" danger>
          <TextField name="confirm" label='Type "DELETE" to confirm' autoComplete="off" />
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
