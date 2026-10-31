import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CardGrid } from "@/components/cards/card-tile";
import { SetLogo } from "@/components/cards/set-tile";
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
    ? {
        title: set.nameEn,
        description: `All cards from ${set.nameEn}, a ${set.series.nameEn} Pokémon card set.`,
      }
    : {};
}

export default async function SetPage({ params }: PageProps<"/sets/[id]">) {
  const set = await getSet(decodeURIComponent((await params).id));
  if (!set) notFound();

  // Cards without an image are not shown; TCGdex adds images later, and the daily sync picks them up.
  const cards = set.cards.filter((c) => c.imageBaseUrl);
  const missing = set.cardCount - cards.length;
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
        {set.logoUrl && (
          <div className="mb-6 h-24 w-72 max-w-full sm:h-28 sm:w-96">
            <SetLogo set={set} priority className="object-left" />
          </div>
        )}
        <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">{set.nameEn}</h1>
        <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-sm">
          <Fact label="Set code" value={<span className="font-mono">{set.id}</span>} />
          {released && <Fact label="Released" value={released} />}
          <Fact
            label="Cards"
            value={set.officialCount ? `${set.cardCount} (${set.officialCount} + secret)` : set.cardCount}
          />
        </dl>
        <SetProgress setId={set.id} total={set.cardCount} />
        {missing > 0 && (
          <p className="mt-6 rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text-muted">
            {missing === 1 ? "1 card is" : `${missing} cards are`} not shown because our data source has no
            image for {missing === 1 ? "it" : "them"} yet.
          </p>
        )}
      </header>

      <div className="mt-12">
        {cards.length > 0 ? (
          <CardGrid cards={cards} priorityCount={6} />
        ) : (
          <p className="text-text-muted">
            Images for this set have not been published by our data source yet.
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
