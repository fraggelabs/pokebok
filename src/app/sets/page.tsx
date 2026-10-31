import type { Metadata } from "next";
import Link from "next/link";
import { CardImage } from "@/components/cards/card-image";
import { PageContainer, PageIntro } from "@/components/layout/page-intro";
import { cardCount, formatReleaseDate } from "@/lib/catalog/display";
import { getSeriesWithSets, type SetSummary } from "@/lib/catalog/queries";

export const metadata: Metadata = { title: "Sets" };

export default async function SetsPage() {
  const series = await getSeriesWithSets();
  const withImages = series
    .map((s) => ({ ...s, sets: s.sets.filter((set) => set.imageCount > 0) }))
    .filter((s) => s.sets.length > 0);
  const comingSoon = series.flatMap((s) =>
    s.sets.filter((set) => set.imageCount === 0).map((set) => ({ ...set, seriesName: s.nameEn })),
  );

  return (
    <PageContainer>
      <PageIntro title="Sets">Japanese sets and series, newest first.</PageIntro>

      {withImages.map((s) => (
        <section key={s.id} aria-labelledby={`series-${s.id}`} className="mt-16">
          <h2 id={`series-${s.id}`} className="text-xl font-semibold tracking-tight">
            {s.nameEn}
            <span lang="ja" className="ml-3 text-sm font-normal text-text-subtle">
              {s.nameJa}
            </span>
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

      {comingSoon.length > 0 && (
        <section aria-labelledby="images-coming" className="mt-24 border-t border-border pt-12">
          <h2 id="images-coming" className="text-xl font-semibold tracking-tight">
            Images coming soon
          </h2>
          <p className="mt-2 max-w-2xl text-text-muted">
            These Japanese sets are in our catalog, but original Japanese card images are not available yet.
            We never substitute images from other editions.
          </p>
          <ul className="mt-6 grid gap-x-8 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
            {comingSoon.map((set) => (
              <li key={set.id}>
                <Link
                  href={`/sets/${encodeURIComponent(set.id)}`}
                  className="flex items-baseline justify-between gap-3 border-b border-border py-2.5 text-sm transition-colors hover:text-accent"
                >
                  <span className="truncate">{set.nameEn}</span>
                  <span className="shrink-0 text-xs text-text-subtle">
                    {set.seriesName} · {formatReleaseDate(set.releaseDate, "year")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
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
          <CardImage baseUrl={set.coverBaseUrl} alt="" nameJa={set.nameJa} sizes="160px" />
        </div>
      </div>
      <div className="mt-4">
        <p className="text-sm leading-snug font-medium group-hover:text-accent">{set.nameEn}</p>
        <p className="mt-0.5 text-xs text-text-subtle">
          <span className="font-mono">{set.id}</span> · {formatReleaseDate(set.releaseDate, "year")} ·{" "}
          {cardCount(set.cardCount)}
        </p>
      </div>
    </Link>
  );
}
