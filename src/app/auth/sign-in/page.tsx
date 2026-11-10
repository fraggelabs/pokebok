import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm, AuthLink, AuthShell } from "@/components/auth/auth-form";
import { safeNextPath } from "@/lib/auth/validation";
import { signIn } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage({ searchParams }: PageProps<"/auth/sign-in">) {
  return (
    <AuthShell
      title="Sign in"
      footer={
        <>
          <p>
            New here? <AuthLink href="/auth/sign-up">Create an account</AuthLink>
          </p>
          <p>
            <AuthLink href="/auth/forgot-password">Forgot your password?</AuthLink>
          </p>
        </>
      }
    >
      <Suspense>
        <SignInForm searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function SignInForm({ searchParams }: { searchParams: PageProps<"/auth/sign-in">["searchParams"] }) {
  const { next, error } = await searchParams;
  const nextPath = safeNextPath(typeof next === "string" ? next : null);
  return (
    <>
      {error === "link" && (
        <p role="alert" className="mb-6 rounded-corner border border-border bg-surface px-4 py-3 text-sm">
          That link is invalid or has expired. Please sign in or request a new link.
        </p>
      )}
      <AuthForm
        captcha
        action={signIn}
        hidden={{ next: nextPath }}
        submitLabel="Sign in"
        pendingLabel="Signing in…"
        fields={[
          { name: "email", label: "Email", type: "email", autoComplete: "email" },
          { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
        ]}
      />
    </>
  );
}
