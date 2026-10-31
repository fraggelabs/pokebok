import type { Metadata } from "next";
import { AuthForm, AuthLink, AuthShell } from "@/components/auth/auth-form";
import { requestPasswordReset } from "../actions";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Reset password"
      footer={
        <p>
          Remembered it? <AuthLink href="/auth/sign-in">Sign in</AuthLink>
        </p>
      }
    >
      <p className="-mt-2 mb-6 text-sm text-text-muted">
        We&apos;ll email you a link to choose a new password.
      </p>
      <AuthForm
        captcha
        action={requestPasswordReset}
        submitLabel="Send reset link"
        pendingLabel="Sending…"
        fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }]}
      />
    </AuthShell>
  );
}
