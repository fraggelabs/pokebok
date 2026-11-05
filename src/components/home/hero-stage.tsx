import type { ReactNode } from "react";
import type { CardSummary } from "@/lib/catalog/queries";
import { CardFan } from "./card-fan";

/**
 * The top of the homepage: a night-sky (or dusk, in light mode) stage with the headline, the
 * search and a fanned hand of real cards. The one bold moment of the page; everything below it
 * stays calm.
 */
export function HeroStage({
  cards,
  cardsLabel,
  search,
}: {
  cards: CardSummary[];
  cardsLabel: string;
  search: ReactNode;
}) {
  return (
    <section
      aria-labelledby="hero-title"
      className="noise relative overflow-hidden rounded-[2rem] border border-[var(--stage-edge)] text-[var(--stage-text)] shadow-stage"
      style={{
        background:
          "radial-gradient(55% 75% at 82% 38%, var(--stage-glow-2), transparent 70%), radial-gradient(45% 55% at 70% 100%, var(--stage-glow), transparent 72%), var(--stage-base)",
      }}
    >
      <div className="grid items-center gap-4 px-6 pt-10 pb-6 sm:px-10 sm:pt-14 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-8 lg:py-14 lg:pr-6">
        <div className="relative z-10">
          <h1
            id="hero-title"
            className="font-display text-[2.6rem] leading-[0.95] font-extrabold tracking-[-0.035em] text-balance sm:text-6xl lg:text-[4.25rem]"
          >
            Collect What You Love
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-pretty opacity-80">
            <span className="block font-medium">
              Beyond the price tag, there&apos;s art worth collecting.
            </span>
            Explore beautiful Pokémon card illustrations, discover hidden gems, and build a collection
            inspired by what you love — not what it&apos;s worth.
          </p>
          {search}
        </div>
        <CardFan cards={cards} label={cardsLabel} />
      </div>
    </section>
  );
}
