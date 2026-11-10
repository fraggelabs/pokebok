import type { ReactNode } from "react";
import { buttonClasses } from "@/components/ui/button";

/** Small shared building blocks for the admin pages. */

export const input =
  "rounded-corner border border-border-strong bg-surface-raised px-3 py-2 text-sm text-text outline-none focus:border-focus";

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-corner border border-border bg-surface p-6">
      <h2 className="mb-4 text-lg font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
}: {
  children: ReactNode;
  variant?: "primary" | "quiet";
}) {
  return (
    <button
      type="submit"
      className={variant === "primary" ? buttonClasses("primary", "sm") : buttonClasses("secondary", "sm")}
    >
      {children}
    </button>
  );
}

export function AdminSkeleton() {
  return <div className="h-64 animate-pulse rounded-corner bg-surface-sunken" />;
}
