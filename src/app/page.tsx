import Link from "next/link";
import { CardSlot } from "@/components/cards/card-slot";
import { PageContainer, PageIntro } from "@/components/layout/page-intro";

export default function HomePage() {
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

      <section aria-labelledby="weekly-theme" className="mt-20">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs tracking-[0.2em] text-text-subtle uppercase">Weekly theme</p>
            <h2 id="weekly-theme" className="mt-2 text-2xl font-semibold tracking-tight">
              Coming soon
            </h2>
          </div>
        </div>
        <div className="mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 sm:gap-6 [&::-webkit-scrollbar]:hidden">
          {Array.from({ length: 6 }, (_, i) => (
            <CardSlot key={i} className="w-40 shrink-0 snap-start sm:w-52" />
          ))}
        </div>
      </section>
    </PageContainer>
  );
}
