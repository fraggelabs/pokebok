import type { Metadata } from "next";
import Link from "next/link";
import { CardImage } from "@/components/cards/card-image";
import { PageContainer, PageIntro } from "@/components/layout/page-intro";
import { cardCount, formatReleaseDate } from "@/lib/catalog/display";
import { getSeriesWithSets, type SetSummary } from "@/lib/catalog/queries";

export const metadata: Metadata = { title: "Sets" };

export default async function SetsPage() {
  const series = await getSeriesWithSets();
  // Sets without any card images are left out until TCGdex publishes them.
  const withImages = series
    .map((s) => ({ ...s, sets: s.sets.filter((set) => set.imageCount > 0) }))
    .filter((s) => s.sets.length > 0);

  return (
    <PageContainer>
      <PageIntro title="Sets">Every English Pokémon card set, by series, newest first.</PageIntro>

      {withImages.map((s) => (
        <section key={s.id} aria-labelledby={`series-${s.id}`} className="mt-16">
          <h2 id={`series-${s.id}`} className="text-xl font-semibold tracking-tight">
            {s.nameEn}
          </h2>
          <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 xl:grid-cols-5">
            {s.sets.map((set) => (
              <li key={set.id}>
                <SetTile set={set} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </PageContainer>
  );
}

function SetTile({ set }: { set: SetSummary }) {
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
