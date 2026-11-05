/**
 * Which way a card's evolution line applies. The line itself is per species, the rules of a card
 * aren't: a Basic Pikachu doesn't evolve from Pichu, and Charizard V doesn't evolve into anything,
 * even though the species do.
 */

// Cards that never evolve further, whatever their species does.
const NO_FURTHER_STAGE = /\b(ex|EX|GX|V|VMAX|VSTAR|BREAK)\b|^(Radiant|Shining)\s|LV\.X/;

export function evolutionDirections(card: { stage: string | null; nameEn: string }) {
  return {
    from: card.stage === "Stage1" || card.stage === "Stage2",
    into: (card.stage === "Basic" || card.stage === "Stage1") && !NO_FURTHER_STAGE.test(card.nameEn),
  };
}
