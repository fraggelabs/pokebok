import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm, AuthShell } from "@/components/auth/auth-form";
import { safeNextPath } from "@/lib/auth/validation";
import { signOut, verifySecondStep } from "../actions";
import { buttonClasses } from "@/components/ui/button";

export const metadata: Metadata = { title: "Two-step verification", robots: { index: false } };

export default function SecondStepPage({ searchParams }: PageProps<"/auth/mfa">) {
  return (
    <AuthShell
      title="Two-step verification"
      footer={
        <>
          <p>Lost your phone? Email us from the address on your account and we&apos;ll help you back in.</p>
          <form action={signOut}>
            <button type="submit" className={buttonClasses("ghost", "sm")}>
              Sign out
            </button>
          </form>
        </>
      }
    >
      <p className="mb-6 text-sm text-text-muted">
        Open your authenticator app and enter the 6-digit code for PokeBok.
      </p>
      <Suspense>
        <CodeForm searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function CodeForm({ searchParams }: { searchParams: PageProps<"/auth/mfa">["searchParams"] }) {
  const { next } = await searchParams;
  return (
    <AuthForm
      action={verifySecondStep}
      hidden={{ next: safeNextPath(typeof next === "string" ? next : null) }}
      submitLabel="Verify"
      pendingLabel="Checking…"
      fields={[
        { name: "code", label: "Code", type: "text", autoComplete: "one-time-code", inputMode: "numeric" },
      ]}
    />
  );
}
