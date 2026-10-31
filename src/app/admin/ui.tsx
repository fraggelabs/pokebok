import type { ReactNode } from "react";

/** Small shared building blocks for the admin pages. */

export const input =
  "rounded-lg border border-border-strong bg-surface-raised px-3 py-2 text-sm text-text outline-none focus:border-accent";

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-surface p-6">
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
      className={
        variant === "primary"
          ? "rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-accent-contrast hover:opacity-90"
          : "rounded-full border border-border-strong px-3 py-1 text-xs hover:bg-surface-sunken"
      }
    >
      {children}
    </button>
  );
}

export function AdminSkeleton() {
  return <div className="h-64 animate-pulse rounded-xl bg-surface-sunken" />;
}
