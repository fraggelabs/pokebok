import "./card-fan.css";
import Link from "next/link";
import type { CSSProperties } from "react";
import { CardHolo } from "@/components/cards/card-holo";
import { CardImage } from "@/components/cards/card-image";
import { cardNumber } from "@/lib/catalog/display";
import { pickShowpieces } from "@/lib/catalog/effects";
import type { CardSummary } from "@/lib/catalog/queries";
import { FanList } from "./fan-touch";

// Placement of up to five cards, from the left: offset, drop and tilt (multiplied by --spread).
const PLACES = [
  { x: "-8.6rem", y: "1.5rem", r: "-13deg" },
  { x: "-4.4rem", y: "0.4rem", r: "-6.5deg" },
  { x: "0rem", y: "0rem", r: "0deg" },
  { x: "4.4rem", y: "0.4rem", r: "6.5deg" },
  { x: "8.6rem", y: "1.5rem", r: "13deg" },
];

/**
 * A fanned hand of real cards (with their holo finish) that spreads out under the pointer.
 * The showiest finishes are picked, and the showiest card takes the middle.
 */
export function CardFan({ cards, label }: { cards: CardSummary[]; label: string }) {
  const picked = pickShowpieces(
    cards.filter((c) => c.imageBaseUrl),
    5,
  );
  // Best card in the middle, the next two beside it, the last two on the outside.
  const hand = [picked[3], picked[1], picked[0], picked[2], picked[4]].filter(
    (card): card is CardSummary => !!card,
  );
  // Fewer than five: use the middle places.
  const places = PLACES.slice((5 - hand.length) >> 1);

  return (
    <FanList label={label}>
      {hand.map((card, i) => {
        const place = places[i];
        const edge = i === 0 || i === hand.length - 1;
        return (
          <li
            key={card.id}
            className="fan__card"
            data-edge={hand.length === 5 && edge ? "" : undefined}
            style={
              {
                "--x": place.x,
                "--y": place.y,
                "--r": place.r,
                "--i": i,
                "--z": 5 - Math.abs(2 - i),
              } as CSSProperties
            }
          >
            <Link href={`/cards/${encodeURIComponent(card.id)}`} prefetch={false}>
              <CardHolo
                profile={card.effectProfile}
                setId={card.setId}
                stage={card.stage}
                rarityCode={card.rarityCode}
                category={card.category}
                cardId={card.id}
                mode="showcase"
              >
                <CardImage
                  baseUrl={card.imageBaseUrl}
                  alt={`${card.nameEn} (${cardNumber(card)})`}
                  name={card.nameEn}
                  sizes="184px"
                  priority
                />
              </CardHolo>
            </Link>
          </li>
        );
      })}
    </FanList>
  );
}
