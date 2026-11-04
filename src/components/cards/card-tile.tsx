import Link from "next/link";
import type { CardSummary } from "@/lib/catalog/queries";
import { cardNumber } from "@/lib/catalog/display";
import { ROW_BLEED, ScrollRow, type RowBleed } from "@/components/ui/scroll-row";
import { QuickCollect } from "@/components/collection/quick-collect";
import { CardHolo } from "./card-holo";
import { CardImage, MissingCardImage } from "./card-image";

export function CardTile({
  card,
  sizes,
  priority,
  wishlisted,
  dimmed,
}: {
  card: CardSummary;
  sizes?: string;
  priority?: boolean;
  /** Marks the card as on the user's wishlist, where owned cards are shown beside it. */
  wishlisted?: boolean;
  /** Darkens the card, for one the user doesn't own shown among those they do; hovering lifts it. */
  dimmed?: boolean;
}) {
  const name = card.nameEn;
  return (
    // The collect and wishlist buttons sit beside the name, outside the link (a button can't be
    // inside one); the name makes room for them only when they are there (signed in).
    <div className="relative [&:has([data-quick=one])_[data-caption]]:pr-10 [&:has([data-quick=two])_[data-caption]]:pr-[4.75rem]">
      {/* No prefetch: a page shows dozens of cards, and each prefetch makes Vercel render and
          store that card's page (ISR writes, limited on the free plan). */}
      <Link
        href={`/cards/${encodeURIComponent(card.id)}`}
        prefetch={false}
        className="group block focus-visible:outline-none"
      >
        <div
          className={`rounded-card shadow-card transition duration-300 ease-out group-hover:-translate-y-1 group-hover:shadow-card-hover group-focus-visible:ring-2 group-focus-visible:ring-accent group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-bg ${
            wishlisted ? "outline-3 outline-offset-2 outline-cta" : ""
          }`}
        >
          {/* A wrapper of its own, so that the wishlist outline around it stays bright. */}
          <div
            data-unowned={dimmed ? "" : undefined}
            className={
              dimmed
                ? "rounded-card brightness-[.45] saturate-[.7] transition duration-300 group-hover:brightness-100 group-hover:saturate-100 group-focus-visible:brightness-100 group-focus-visible:saturate-100"
                : undefined
            }
          >
            {card.imageBaseUrl ? (
              <CardHolo
                profile={card.effectProfile}
                setId={card.setId}
                stage={card.stage}
                rarityCode={card.rarityCode}
                cardId={card.id}
                mode="tile"
              >
                <CardImage
                  baseUrl={card.imageBaseUrl}
                  alt={`${name} (${cardNumber(card)})`}
                  name={name}
                  sizes={sizes}
                  priority={priority}
                />
              </CardHolo>
            ) : (
              <MissingCardImage name={name} />
            )}
          </div>
        </div>
        <div data-caption className="mt-2.5 px-0.5">
          <p className="truncate text-sm font-medium" title={name}>
            {name}
          </p>
          <p className="font-mono text-[0.6875rem] text-text-subtle">{cardNumber(card)}</p>
          {wishlisted && (
            <p className="mt-1 w-fit rounded-full bg-cta px-2 py-px text-[0.6875rem] font-semibold text-cta-text">
              Wishlist
            </p>
          )}
        </div>
      </Link>
      <div className="absolute right-0 bottom-0.5">
        <QuickCollect cardId={card.id} name={name} />
      </div>
    </div>
  );
}

export function CardGrid({ cards, priorityCount = 0 }: { cards: CardSummary[]; priorityCount?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {cards.map((card, i) => (
        <li key={card.id}>
          <CardTile card={card} priority={i < priorityCount} />
        </li>
      ))}
    </ul>
  );
}

// A sideways scroller also clips vertically, so the row keeps room above the cards (pt-3, offset
// by -mt-3) for the hover lift and tilt; without it the top corners are cut off square.
export function CardRow({
  cards,
  label,
  bleed = "page",
}: {
  cards: CardSummary[];
  label?: string;
  bleed?: RowBleed;
}) {
  return (
    <ScrollRow
      label={label}
      className={`-mt-3 snap-x snap-mandatory gap-4 pt-3 pb-4 sm:gap-6 ${ROW_BLEED[bleed]}`}
    >
      {cards.map((card) => (
        <li key={card.id} className="w-36 shrink-0 snap-start sm:w-44">
          <CardTile card={card} sizes="176px" />
        </li>
      ))}
    </ScrollRow>
  );
}
