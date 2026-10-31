import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CardGrid } from "@/components/cards/card-tile";
import { SetProgress } from "@/components/collection/collection-buttons";
import { PageContainer } from "@/components/layout/page-intro";
import { formatReleaseDate } from "@/lib/catalog/display";
import { getSet, getSetIds } from "@/lib/catalog/queries";

export async function generateStaticParams() {
  return (await getSetIds()).map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps<"/sets/[id]">): Promise<Metadata> {
  const set = await getSet(decodeURIComponent((await params).id));
  return set
    ? { title: set.nameEn, description: `${set.nameEn} (${set.nameJa}) — Japanese Pokémon card set.` }
    : {};
}

export default async function SetPage({ params }: PageProps<"/sets/[id]">) {
  const set = await getSet(decodeURIComponent((await params).id));
  if (!set) notFound();

  const missing = set.cardCount - set.imageCount;
  const released = formatReleaseDate(set.releaseDate);

  return (
    <PageContainer>
      <nav aria-label="Breadcrumb" className="text-sm text-text-subtle">
        <Link href="/sets" className="hover:text-text">
          Sets
        </Link>{" "}
        / {set.series.nameEn}
      </nav>
      <header className="mt-4 max-w-3xl">
        <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">{set.nameEn}</h1>
        <p lang="ja" className="mt-2 text-lg text-text-muted">
          {set.nameJa}
        </p>
        <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-sm">
          <Fact label="Set code" value={<span className="font-mono">{set.id}</span>} />
          {released && <Fact label="Released" value={released} />}
          <Fact
            label="Cards"
            value={set.officialCount ? `${set.cardCount} (${set.officialCount} + secret)` : set.cardCount}
          />
          {set.nameSource !== "official" && (
            <Fact
              label="English name"
              value={set.nameSource === "community" ? "Community translation" : "Our translation"}
            />
          )}
        </dl>
        <SetProgress setId={set.id} total={set.cardCount} />
        {missing > 0 && (
          <p className="mt-6 rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text-muted">
            {set.imageCount === 0
              ? "Original Japanese images for this set are not available yet."
              : `${missing} of ${set.cardCount} cards do not have an original Japanese image yet.`}{" "}
            We never show images from other editions instead.
          </p>
        )}
      </header>

      <div className="mt-12">
        {set.cards.length > 0 ? (
          <CardGrid cards={set.cards} priorityCount={6} />
        ) : (
          <p className="text-text-muted">
            The card list for this set has not been published by our data source yet.
          </p>
        )}
      </div>
    </PageContainer>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs tracking-wide text-text-subtle uppercase">{label}</dt>
      <dd className="mt-1">{value}</dd>
    </div>
  );
}
