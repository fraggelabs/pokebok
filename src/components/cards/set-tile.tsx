import Link from "next/link";
import { cardCount, formatReleaseDate } from "@/lib/catalog/display";
import type { SetSummary } from "@/lib/catalog/queries";
import { CardImage } from "./card-image";

export function SetTile({ set }: { set: SetSummary }) {
  return (
    <Link href={`/sets/${encodeURIComponent(set.id)}`} className="group block">
      <div className="relative mx-auto w-3/4 pt-3">
        {/* A slightly fanned stack suggests a set without competing with real card art. */}
        <div className="absolute inset-x-0 top-3 aspect-card translate-x-2 rotate-3 rounded-card bg-surface-sunken" />
        <div className="absolute inset-x-0 top-3 aspect-card translate-x-1 rotate-[1.5deg] rounded-card bg-border" />
        <div className="relative rounded-card shadow-card transition duration-300 group-hover:-translate-y-1 group-hover:shadow-card-hover">
          <CardImage baseUrl={set.coverBaseUrl} alt="" name={set.nameEn} sizes="160px" />
        </div>
      </div>
      <div className="mt-4">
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
        <li key={set.id} className="w-40 shrink-0 snap-start sm:w-48">
          <SetTile set={set} />
        </li>
      ))}
    </ul>
  );
}
