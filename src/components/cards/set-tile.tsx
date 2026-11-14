/* eslint-disable @next/next/no-img-element -- set logos are served as-is from TCGdex (through our domain) */
import Link from "next/link";
import { ROW_BLEED, ScrollRow, type RowBleed } from "@/components/ui/scroll-row";
import { cardCount, formatReleaseDate } from "@/lib/catalog/display";
import { viaOurDomain } from "@/lib/catalog/images";
import type { SetSummary } from "@/lib/catalog/queries";
import { setLogoIsShared, setLogoSrc } from "@/lib/catalog/set-logos";

/** Full-bleed covers of our own (public/brand/sets), used only while TCGdex has no logo for the set. */
const LOCAL_COVERS: Record<string, string> = {
  "30th": "/brand/sets/30th.webp",
};

/**
 * A set's cover: its logo on a light panel (logos are made for light backgrounds), sized so wide
 * and square logos carry similar weight and small files are never blown up. Sets without a logo,
 * or with a shared one, show their name. Decorative: the name is also shown as text next to it.
 */
export function SetCover({
  set,
  priority,
  className = "",
}: {
  set: Pick<SetSummary, "id" | "nameEn" | "logoUrl">;
  priority?: boolean;
  className?: string;
}) {
  const shared = setLogoIsShared(set.id);
  const src = setLogoSrc(set);
  const logo = src && viaOurDomain(src);
  const localCover = !set.logoUrl ? LOCAL_COVERS[set.id] : undefined;
  if (localCover) {
    return (
      <div className={`overflow-hidden rounded-corner bg-logo-panel ${className}`}>
        <img
          src={localCover}
          alt=""
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className="h-full w-full object-cover"
        />
      </div>
    );
  }
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 rounded-corner bg-logo-panel p-4 text-logo-panel-text ${className}`}
    >
      {logo && (
        <img
          src={logo}
          alt=""
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className={`h-auto min-h-0 w-auto object-contain ${shared ? "max-h-[45%] max-w-[50%]" : "max-h-[72%] max-w-[85%]"}`}
        />
      )}
      {(!logo || shared) && (
        <span
          aria-hidden
          className={`text-center leading-tight font-semibold tracking-tight text-balance ${logo ? "text-sm" : "text-xl"}`}
        >
          {set.nameEn}
        </span>
      )}
    </div>
  );
}

/**
 * A set's logo as a small light badge (on a card page), the logo filling its height. Sets without
 * a logo, or with a shared one, show their name beside or instead of it.
 */
export function SetBadge({ set }: { set: Pick<SetSummary, "id" | "nameEn" | "logoUrl"> }) {
  const shared = setLogoIsShared(set.id);
  const src = setLogoSrc(set);
  const logo = src && viaOurDomain(src);
  // A set with a cover of our own (and no logo) shows that cover, as its tile on the Sets page does.
  const localCover = !set.logoUrl ? LOCAL_COVERS[set.id] : undefined;
  if (!logo && localCover) {
    return (
      <span className="inline-block aspect-[16/10] h-16 overflow-hidden rounded-corner bg-logo-panel shadow-card">
        <img src={localCover} alt={set.nameEn} decoding="async" className="h-full w-full object-cover" />
      </span>
    );
  }
  return (
    <span className="inline-flex h-16 items-center gap-3 rounded-corner bg-logo-panel px-4 py-2.5 font-semibold text-logo-panel-text shadow-card">
      {logo && (
        <img
          src={logo}
          alt={shared ? "" : set.nameEn}
          decoding="async"
          className="h-full w-auto max-w-40 object-contain"
        />
      )}
      {(!logo || shared) && <span>{set.nameEn}</span>}
    </span>
  );
}

/**
 * A set as a booster pack on the shelf: the cover lifts on hover and a band of foil light sweeps
 * across it once, like a pack turned under a lamp.
 */
export function SetTile({ set }: { set: SetSummary }) {
  return (
    <Link href={`/sets/${encodeURIComponent(set.id)}`} className="group block active:scale-[0.98]">
      <div className="relative overflow-hidden rounded-corner border border-border shadow-card transition duration-300 group-hover:-translate-y-1 group-hover:shadow-card-hover">
        <SetCover set={set} className="aspect-[16/10]" />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/45 to-transparent opacity-0 transition-[left,opacity] duration-700 ease-out group-hover:left-[120%] group-hover:opacity-100 motion-reduce:hidden"
        />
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
export function SetRow({ sets, bleed = "page" }: { sets: SetSummary[]; bleed?: RowBleed }) {
  return (
    <ScrollRow className={`-mt-3 snap-x snap-mandatory gap-4 pt-3 pb-4 sm:gap-6 ${ROW_BLEED[bleed]}`}>
      {sets.map((set) => (
        <li key={set.id} className="w-56 shrink-0 snap-start sm:w-64">
          <SetTile set={set} />
        </li>
      ))}
    </ScrollRow>
  );
}
