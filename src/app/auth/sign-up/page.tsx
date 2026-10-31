import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm, AuthLink, AuthShell } from "@/components/auth/auth-form";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/validation";
import { signUp } from "../actions";

export const metadata: Metadata = { title: "Create account" };

export default function SignUpPage() {
  return (
    <AuthShell
      title="Create account"
      footer={
        <p>
          Already have an account? <AuthLink href="/auth/sign-in">Sign in</AuthLink>
        </p>
      }
    >
      <p className="-mt-2 mb-6 text-sm leading-relaxed text-text-muted">
        An account keeps your collection and wishlist in sync across devices. Browsing never needs one.
      </p>
      <AuthForm
        captcha
        action={signUp}
        submitLabel="Create account"
        pendingLabel="Creating account…"
        fields={[
          { name: "email", label: "Email", type: "email", autoComplete: "email" },
          {
            name: "password",
            label: "Password",
            type: "password",
            autoComplete: "new-password",
            hint: `At least ${MIN_PASSWORD_LENGTH} characters.`,
          },
        ]}
        extra={
          <label className="flex items-start gap-2.5 text-sm text-text-muted">
            <input type="checkbox" name="terms" required className="mt-1 accent-accent" />
            <span>
              I accept the{" "}
              <Link href="/legal/terms" className="underline underline-offset-4">
                Terms
              </Link>{" "}
              and have read the{" "}
              <Link href="/legal/privacy" className="underline underline-offset-4">
                Privacy Policy
              </Link>
              .
            </span>
          </label>
        }
      />
    </AuthShell>
  );
}
