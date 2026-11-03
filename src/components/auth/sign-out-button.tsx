"use client";

import { useTransition } from "react";
import { signOut } from "@/app/auth/actions";
import { buttonClasses } from "@/components/ui/button";

type Variant = Parameters<typeof buttonClasses>[0];
type Size = Parameters<typeof buttonClasses>[1];

/**
 * Signs out, then loads the homepage in full so that no page cached under the session (the
 * collection, the account page) can be shown afterwards, e.g. on a shared computer.
 */
export function SignOutButton({ variant = "secondary", size }: { variant?: Variant; size?: Size }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={buttonClasses(variant, size)}
      onClick={() =>
        startTransition(async () => {
          await signOut();
          // A full load on purpose: no page cached under the old session may be shown.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign("/");
        })
      }
    >
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}
