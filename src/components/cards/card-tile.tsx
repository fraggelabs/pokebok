import Link from "next/link";
import type { CardSummary } from "@/lib/catalog/queries";
import { cardDisplayName, cardNumber, isUntranslated } from "@/lib/catalog/display";
import { CardHolo } from "./card-holo";
import { CardImage, MissingCardImage } from "./card-image";

export function CardTile({
  card,
  sizes,
  priority,
}: {
  card: CardSummary;
  sizes?: string;
  priority?: boolean;
}) {
  const name = cardDisplayName(card);
  return (
    <Link href={`/cards/${encodeURIComponent(card.id)}`} className="group block focus-visible:outline-none">
      <div className="rounded-card shadow-card transition duration-300 ease-out group-hover:-translate-y-1 group-hover:shadow-card-hover group-focus-visible:ring-2 group-focus-visible:ring-accent group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-bg">
        {card.imageBaseUrl ? (
          <CardHolo profile={card.effectProfile} mode="tile">
            <CardImage
              baseUrl={card.imageBaseUrl}
              alt={`${name} (${cardNumber(card)})`}
              nameJa={card.nameJa}
              sizes={sizes}
              priority={priority}
            />
          </CardHolo>
        ) : (
          <MissingCardImage nameJa={card.nameJa} />
        )}
      </div>
      <div className="mt-2.5 px-0.5">
        <p
          className="truncate text-sm font-medium"
          lang={isUntranslated(card) ? "ja" : undefined}
          title={isUntranslated(card) ? "English name not available yet" : name}
        >
          {name}
        </p>
        <p className="font-mono text-[0.6875rem] text-text-subtle">{cardNumber(card)}</p>
      </div>
    </Link>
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

export function CardRow({ cards }: { cards: CardSummary[] }) {
  return (
    <ul className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:gap-6 sm:px-6 lg:-mx-8 lg:px-8 [&::-webkit-scrollbar]:hidden">
      {cards.map((card) => (
        <li key={card.id} className="w-36 shrink-0 snap-start sm:w-44">
          <CardTile card={card} sizes="176px" />
        </li>
      ))}
    </ul>
  );
}
