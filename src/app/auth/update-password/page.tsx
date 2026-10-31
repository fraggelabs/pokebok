import type { Metadata } from "next";
import { AuthForm, AuthShell } from "@/components/auth/auth-form";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/validation";
import { updatePassword } from "../actions";

export const metadata: Metadata = { title: "Choose a new password" };

export default function UpdatePasswordPage() {
  return (
    <AuthShell title="Choose a new password">
      <AuthForm
        action={updatePassword}
        submitLabel="Save password"
        pendingLabel="Saving…"
        fields={[
          {
            name: "password",
            label: "New password",
            type: "password",
            autoComplete: "new-password",
            hint: `At least ${MIN_PASSWORD_LENGTH} characters.`,
          },
          { name: "confirm", label: "Repeat new password", type: "password", autoComplete: "new-password" },
        ]}
      />
    </AuthShell>
  );
}
