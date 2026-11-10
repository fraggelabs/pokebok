import type { Metadata } from "next";
import { SetTile } from "@/components/cards/set-tile";
import { PageContainer } from "@/components/layout/page-intro";
import { PageTop } from "@/components/layout/page-top";
import { Panel } from "@/components/ui/panel";
import { cardCount, newestSeriesFirst } from "@/lib/catalog/display";
import { getSeriesWithSets, type SetSummary } from "@/lib/catalog/queries";

export const metadata: Metadata = { title: "Sets" };

/**
 * Each series gets a faint wash of its own from the panel's corner, taking turns through these
 * hues so neighbouring series never match. The same strength reads in light and dark.
 */
const SERIES_TONES = [
  // The one bronze glow, then the other site colours and a calm sage at about the same strength
  // (docs/decisions.md).
  "var(--stage-glow-2)",
  ...["#a592f0", "#f07a62", "#7fb39f", "#e0b45a"].map((hue) => `color-mix(in srgb, ${hue} 38%, transparent)`),
];

export default async function SetsPage() {
  const series = await getSeriesWithSets();
  // Sets without any card images are left out until TCGdex publishes them.
  const withImages = newestSeriesFirst(
    series
      .map((s) => ({ ...s, sets: s.sets.filter((set) => set.imageCount > 0) }))
      .filter((s) => s.sets.length > 0),
  );

  return (
    <PageContainer>
      <PageTop
        id="sets-title"
        title="Sets"
        image={{ src: "/brand/sets-top.webp", dark: "/brand/sets-top-dark-2.webp", width: 2172, height: 724 }}
      >
        Every English Pokémon card set, by series, newest first.
      </PageTop>

      <div className="mt-12 grid grid-cols-1 gap-6 sm:gap-8">
        {withImages.map((s, i) => (
          <Panel key={s.id} aria-labelledby={`series-${s.id}`} tone={SERIES_TONES[i % SERIES_TONES.length]}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h2
                id={`series-${s.id}`}
                className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl"
              >
                {s.nameEn}
              </h2>
              <p className="text-sm text-text-muted">{seriesFacts(s.sets)}</p>
            </div>
            <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 xl:grid-cols-5">
              {s.sets.map((set) => (
                <li key={set.id}>
                  <SetTile set={set} />
                </li>
              ))}
            </ul>
          </Panel>
        ))}
      </div>
    </PageContainer>
  );
}

/** "12 sets, 2023 to 2026, 3,412 cards" */
function seriesFacts(sets: SetSummary[]): string {
  const years = sets.map((s) => s.releaseDate?.slice(0, 4)).filter((y): y is string => !!y);
  const first = years.length ? years.reduce((a, b) => (a < b ? a : b)) : null;
  const last = years.length ? years.reduce((a, b) => (a > b ? a : b)) : null;
  const span = first && last ? (first === last ? first : `${first} to ${last}`) : null;
  const cards = sets.reduce((sum, s) => sum + s.imageCount, 0);
  return [`${sets.length} ${sets.length === 1 ? "set" : "sets"}`, span, cardCount(cards)]
    .filter(Boolean)
    .join(", ");
}
