import type { ReactNode } from "react";

/** One fact in a `<dl>` grid: a small label over its value (a card's details, a Pokémon's facts). */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-corner bg-surface-sunken/70 px-4 py-3">
      <dt className="text-xs text-text-subtle">{label}</dt>
      <dd className="mt-1 font-medium break-words">{children}</dd>
    </div>
  );
}
