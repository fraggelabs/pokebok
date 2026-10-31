import Link from "next/link";
import { CardRow } from "@/components/cards/card-tile";
import { PageContainer, PageIntro } from "@/components/layout/page-intro";
import { getLatestCards } from "@/lib/catalog/queries";

export default async function HomePage() {
  const latest = await getLatestCards(16);
  return (
    <PageContainer>
      <PageIntro eyebrow="Japanese Pokémon cards" title="A gallery for the cards you love.">
        Explore Japanese sets, discover illustrators and build your own collection — with the artwork front
        and center.
      </PageIntro>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/explore"
          className="rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-accent-contrast transition-opacity hover:opacity-90"
        >
          Explore cards
        </Link>
        <Link
          href="/sets"
          className="rounded-full border border-border-strong px-5 py-2.5 text-sm font-medium transition-colors hover:bg-surface-sunken"
        >
          Browse sets
        </Link>
      </div>

      <section aria-labelledby="latest-releases" className="mt-20">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs tracking-[0.2em] text-text-subtle uppercase">New in Japan</p>
            <h2 id="latest-releases" className="mt-2 text-2xl font-semibold tracking-tight">
              Latest releases
            </h2>
          </div>
          <Link href="/explore" className="shrink-0 text-sm text-text-muted hover:text-text">
            View all
          </Link>
        </div>
        <CardRow cards={latest} />
      </section>
    </PageContainer>
  );
}
