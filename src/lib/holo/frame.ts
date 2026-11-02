/**
 * Card layout eras, for the artwork window that classic and reverse holo mask around
 * (holo.css, data-frame). Derived from the TCGdex set id; anything newer or unknown uses the
 * Sword & Shield / Scarlet & Violet / Mega Evolution layout.
 */
export type CardFrame = "wotc" | "ecard" | "ex" | "dp" | "hgss" | "bw" | "sm" | "modern";

const FRAMES: [RegExp, CardFrame][] = [
  [/^(base\d|basep|gym|neo|np|lc|si)/, "wotc"],
  [/^ecard/, "ecard"],
  [/^(ex\d|pop)/, "ex"],
  [/^(dp|pl)/, "dp"],
  [/^(hgss|col)/, "hgss"],
  [/^(bw|xy|g1|dc1)/, "bw"],
  [/^sm/, "sm"],
];

export function cardFrame(setId: string): CardFrame {
  return FRAMES.find(([pattern]) => pattern.test(setId))?.[1] ?? "modern";
}

/**
 * The small portrait of what an evolved (or restored) Pokémon comes from, printed over the
 * artwork's top-left corner. It is not foil, so the holo leaves it out (holo.css, data-portrait).
 * e-Card, EX and HeartGold & SoulSilver print it outside the artwork, so nothing is cut out there.
 */
export type Portrait =
  | "wotc-star"
  | "neo-ring"
  | "dp-ring"
  | "bw-ring"
  | "evolutions-star"
  | "sm-octagon"
  | "swsh-box"
  | "sv-ring";

const PORTRAITS: [RegExp, Portrait | null][] = [
  [/^(neo|si)/, "neo-ring"],
  [/^(base\d|basep|gym|lc|np)/, "wotc-star"],
  [/^(ecard|ex\d|pop|hgss|col)/, null],
  [/^(dp|pl)/, "dp-ring"],
  // Evolutions reprints the Base Set layout.
  [/^xy12/, "evolutions-star"],
  [/^(bw|xy|g1|dc1)/, "bw-ring"],
  [/^sm/, "sm-octagon"],
  [/^swsh/, "swsh-box"],
];

/** Rarities printed in a set's regular Pokémon layout (full arts and specials have their own). */
const REGULAR_RARITIES = new Set(["common", "uncommon", "rare", "holo-rare", "rare-holo"]);

export type ArtMaskKind = "basic" | "evolved";

/** Where a mask lands on a card: left, top, width and height in % of the card's width. */
export type MaskPlacement = [number, number, number, number];

/**
 * Which of its set's exact artwork masks a card uses (public/holo-masks, made by
 * scripts/holo/art-masks.ts): regular Pokémon only; anything else keeps the era's window.
 */
export function artMaskKind(card: {
  stage: string | null;
  suffix: string | null;
  rarity: string | null;
}): ArtMaskKind | null {
  if (card.suffix || (card.rarity && !REGULAR_RARITIES.has(card.rarity))) return null;
  if (card.stage === "Basic") return "basic";
  if (card.stage === "Stage1" || card.stage === "Stage2" || card.stage === "RESTORED") return "evolved";
  return null;
}

export function evolutionPortrait(setId: string, stage: string | null | undefined): Portrait | null {
  if (stage !== "Stage1" && stage !== "Stage2" && stage !== "RESTORED") return null;
  const match = PORTRAITS.find(([pattern]) => pattern.test(setId));
  return match ? match[1] : "sv-ring";
}
