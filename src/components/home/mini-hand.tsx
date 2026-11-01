import { CardImage } from "@/components/cards/card-image";
import type { CardSummary } from "@/lib/catalog/queries";

/** Three small cards fanned together: the thumbnail of a highlight. Decorative. */
export function MiniHand({ cards }: { cards: CardSummary[] }) {
  const hand = cards.filter((c) => c.imageBaseUrl).slice(0, 3);
  const tilt = ["-rotate-[10deg] translate-y-1", "z-10", "rotate-[10deg] translate-y-1"];
  return (
    <div aria-hidden className="flex justify-center py-1">
      {hand.map((card, i) => (
        <div key={card.id} className={`-mx-2.5 w-[38%] shadow-card ${tilt[i] ?? ""} rounded-card`}>
          <CardImage baseUrl={card.imageBaseUrl} alt="" name={card.nameEn} sizes="72px" />
        </div>
      ))}
    </div>
  );
}
