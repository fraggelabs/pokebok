/**
 * Card layout eras, for the artwork window that classic and reverse holo mask around
 * (holo.css, data-frame). Derived from the TCGdex set id; anything newer or unknown uses the
 * Sword & Shield / Scarlet & Violet / Mega Evolution layout.
 */
export type CardFrame =
  "wotc" | "ecard" | "ex" | "dp" | "hgss" | "bw" | "sm" | "sm-trainer" | "modern" | "modern-trainer";

const FRAMES: [RegExp, CardFrame][] = [
  [/^(base\d|basep|gym|neo|np|lc|si)/, "wotc"],
  [/^ecard/, "ecard"],
  [/^(ex\d|pop)/, "ex"],
  [/^(dp|pl)/, "dp"],
  [/^(hgss|col)/, "hgss"],
  [/^(bw|xy|g1|dc1)/, "bw"],
  [/^sm/, "sm"],
];

/** Sword & Shield, Celebrations, Scarlet & Violet, Mega Evolution: trainers print their artwork lower. */
const MODERN_TRAINER_SETS = /^(swsh|sv|me\d|cel25$)/;

/** Sun & Moon trainers (supporters, items, tools) print a taller artwork, lower on the card. */
const SM_TRAINER_SETS = /^sm/;

export function cardFrame(setId: string, category?: string | null): CardFrame {
  if (category === "trainer" && MODERN_TRAINER_SETS.test(setId)) return "modern-trainer";
  if (category === "trainer" && SM_TRAINER_SETS.test(setId)) return "sm-trainer";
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

/** What whole-card foil leaves out of the portrait: all of it, or only the disc inside its ring. */
export type PortraitCut = "full" | "disc";

/**
 * Per rarity, from Pokémon TCG Live's foil masks. Gold cards foil the portrait as well, so they
 * are left out, as are the older eras, whose masks aren't available.
 */
const PORTRAIT_CUTS: Record<string, PortraitCut> = {
  "illustration-rare": "full",
  "shiny-rare": "full",
  "double-rare": "disc",
  "mega-attack-rare": "disc",
  "ultra-rare": "disc",
  "special-illustration-rare": "disc",
  "shiny-ultra-rare": "disc",
};

/** Scarlet & Violet, Mega Evolution. */
const PORTRAIT_CUT_SETS = /^(sv|me|30th)/;

/** Classic and reverse holo always leave the portrait out, so this is for whole-card foil only. */
export function portraitCut(card: {
  setId: string;
  stage: string | null | undefined;
  rarity: string | null | undefined;
  profile: string;
}): PortraitCut | null {
  if (card.profile === "none" || card.profile === "holo-classic" || card.profile === "reverse-holo") {
    return null;
  }
  if (!PORTRAIT_CUT_SETS.test(card.setId) || !evolutionPortrait(card.setId, card.stage)) return null;
  return PORTRAIT_CUTS[card.rarity ?? ""] ?? null;
}

/** Where the foil lies on rarities that don't foil the whole card (holo.css, data-foil-zone). */
export type FoilZone = "illustration" | "shiny";

/** The same sets as the portrait cut: the older eras couldn't be checked. */
export function foilZone(card: {
  setId: string;
  rarity: string | null | undefined;
  profile: string;
}): FoilZone | null {
  if (!PORTRAIT_CUT_SETS.test(card.setId)) return null;
  if (card.rarity === "illustration-rare" && card.profile === "illustration-rare") return "illustration";
  if (card.rarity === "shiny-rare" && card.profile === "shiny") return "shiny";
  return null;
}
