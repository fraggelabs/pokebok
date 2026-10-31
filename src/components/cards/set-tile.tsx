/* eslint-disable @next/next/no-img-element -- set logos are served as-is from TCGdex */
import Link from "next/link";
import { cardCount, formatReleaseDate } from "@/lib/catalog/display";
import type { SetSummary } from "@/lib/catalog/queries";

/**
 * The set's logo, or its name when TCGdex has no logo for it. Decorative: the set name is always
 * shown as text next to it.
 */
export function SetLogo({
  set,
  priority,
  className = "",
}: {
  set: Pick<SetSummary, "nameEn" | "logoUrl">;
  priority?: boolean;
  className?: string;
}) {
  return set.logoUrl ? (
    <img
      src={`${set.logoUrl}.webp`}
      alt=""
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      className={`h-full w-full object-contain ${className}`}
    />
  ) : (
    <span
      aria-hidden
      className={`text-center text-lg leading-tight font-semibold tracking-tight text-balance ${className}`}
    >
      {set.nameEn}
    </span>
  );
}

export function SetTile({ set }: { set: SetSummary }) {
  return (
    <Link href={`/sets/${encodeURIComponent(set.id)}`} className="group block">
      <div className="grid aspect-[16/10] place-items-center rounded-xl border border-border bg-surface-raised p-4 shadow-card transition duration-300 group-hover:-translate-y-1 group-hover:shadow-card-hover">
        <SetLogo set={set} />
      </div>
      <div className="mt-3">
        <p className="text-sm leading-snug font-medium group-hover:text-accent">{set.nameEn}</p>
        <p className="mt-0.5 text-xs text-text-subtle">
          <span className="font-mono">{set.id}</span> · {formatReleaseDate(set.releaseDate, "year")} ·{" "}
          {cardCount(set.imageCount)}
        </p>
      </div>
    </Link>
  );
}

/** A sideways-scrolling row of sets, like CardRow. */
export function SetRow({ sets }: { sets: SetSummary[] }) {
  return (
    <ul className="-mx-4 -mt-3 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pt-3 pb-4 sm:-mx-6 sm:gap-6 sm:px-6 lg:-mx-8 lg:px-8 [&::-webkit-scrollbar]:hidden">
      {sets.map((set) => (
        <li key={set.id} className="w-56 shrink-0 snap-start sm:w-64">
          <SetTile set={set} />
        </li>
      ))}
    </ul>
  );
}
