import { isGalleryCard } from "./gallery";
import { sortNumber } from "./names";
import { rarityEffect, type EffectProfile } from "./rarity";

export type { EffectProfile };

/**
 * Chooses the holographic effect profile for a card. TCGdex has no foil data, so the
 * profile is inferred from rarity, the card's place in its set and the variant flags.
 * Admin overrides (card_effect_overrides) win over everything here; the database applies them.
 */

export const EFFECT_PROFILES = [
  "none",
  "holo-classic",
  "reverse-holo",
  "holo-full",
  "full-art-texture",
  "illustration-rare",
  "rainbow",
  "gold",
  "shiny",
  "cosmos",
  "ace-spec",
] as const satisfies readonly EffectProfile[];

export const EFFECT_LABELS: Record<EffectProfile, string> = {
  none: "No foil",
  "holo-classic": "Holo (artwork)",
  "reverse-holo": "Reverse holo",
  "holo-full": "Full-card holo",
  "full-art-texture": "Textured full art",
  "illustration-rare": "Illustration foil",
  rainbow: "Rainbow",
  gold: "Gold",
  shiny: "Shiny glitter",
  cosmos: "Cosmos",
  "ace-spec": "ACE SPEC",
};

/** Finishes that put on the best show, most striking first (anything else ranks after them). */
const SHOWPIECE_ORDER: EffectProfile[] = [
  "illustration-rare",
  "rainbow",
  "gold",
  "full-art-texture",
  "holo-full",
  "shiny",
  "cosmos",
  "ace-spec",
  "holo-classic",
];

/** The `count` showiest cards by finish; ties keep their given order. */
export function pickShowpieces<T extends { effectProfile: EffectProfile }>(cards: T[], count: number): T[] {
  const rank = (card: T) => {
    const i = SHOWPIECE_ORDER.indexOf(card.effectProfile);
    return i < 0 ? SHOWPIECE_ORDER.length : i;
  };
  return cards
    .map((card, i) => ({ card, i }))
    .sort((a, b) => rank(a.card) - rank(b.card) || a.i - b.i)
    .slice(0, count)
    .map(({ card }) => card);
}

export function isEffectProfile(value: unknown): value is EffectProfile {
  return typeof value === "string" && (EFFECT_PROFILES as readonly string[]).includes(value);
}

export type SetCard = {
  name: string;
  rarityCode: string | null;
  category: string;
  trainerType: string | null;
  localId: string;
};

/**
 * Where a set's gold cards start. TCGdex calls both the rainbow and the gold cards of the
 * Sun & Moon and Sword & Shield eras "Secret Rare". The gold run comes last in a set and opens
 * either with a gold item, tool or energy (rainbow trainers are Supporters) or with a gold
 * reprint of a Pokémon that already had a rainbow card in the set (Silver Tempest's Lugia
 * VSTAR). Reprints only count after the set's rainbow Supporters: before them, a repeated name
 * is an alternate-art and rainbow pair (Evolving Skies). Every secret rare from the start on is
 * gold. Null when the set has neither.
 */
export function goldSecretStart(cards: SetCard[]): number | null {
  const secrets = cards
    .filter((c) => c.rarityCode === "secret-rare")
    .map((c) => ({ ...c, number: sortNumber(c.localId) }))
    .filter((c): c is SetCard & { number: number } => c.number !== null)
    .sort((a, b) => a.number - b.number);
  const lastSupporter = Math.max(
    0,
    ...secrets.filter((c) => c.trainerType === "Supporter").map((c) => c.number),
  );
  const seen = new Set<string>();
  for (const card of secrets) {
    const goldTrainer =
      card.category === "energy" || (card.category === "trainer" && card.trainerType !== "Supporter");
    const reprint = card.category === "pokemon" && card.number > lastSupporter && seen.has(card.name);
    if (goldTrainer || reprint) return card.number;
    seen.add(card.name);
  }
  return null;
}

/**
 * Printed as full arts with the artwork across the whole card, though TCGdex calls them plain
 * "Holo Rare". Nothing in the card data tells them apart, so they are listed by hand.
 */
const FULL_ART_HOLO_RARES = new Set(["cel25-5"]);

/** Gold cards that goldSecretStart() can't find: a lone secret rare with no gold run around it. */
const GOLD_SECRET_RARES = new Set(["cel25-25"]);

export type EffectInput = {
  id: string;
  /** Our rarity code (cards.rarity_code), not the raw TCGdex string. */
  rarityCode: string | null;
  localId: string;
  officialCount: number | null;
  variants: Record<string, boolean> | null;
  /** goldSecretStart() of the card's set. */
  goldFrom: number | null;
};

export function resolveEffectProfile(card: EffectInput): EffectProfile {
  if (FULL_ART_HOLO_RARES.has(card.id)) return "holo-full";
  if (GOLD_SECRET_RARES.has(card.id)) return "gold";
  const code = card.rarityCode;
  if (isGalleryCard(card.id)) {
    // A gallery's secret rares are its gold cards, and its plain rares have no artwork window.
    if (code === "secret-rare") return "gold";
    if (code === "rare" || code === "holo-rare") return "holo-full";
  }
  const number = sortNumber(card.localId);
  if (code === "secret-rare" && card.goldFrom !== null && number !== null && number >= card.goldFrom) {
    return "gold";
  }

  const fromRarity = code ? rarityEffect(code) : null;
  // Plain "Rare" cards (and cards without a known rarity) follow the variant flags: holo or not.
  if (!fromRarity || code === "rare") {
    if (!card.variants?.holo) return "none";
    // Numbered above the official set size: a secret card, usually a textured full art.
    if (!code && card.officialCount && number !== null && number > card.officialCount) {
      return "full-art-texture";
    }
    return "holo-classic";
  }
  return fromRarity;
}

/** Whether the detail view can offer a reverse-holo version of a non-holo card. */
export function hasReverseVariant(variants: Record<string, boolean> | null): boolean {
  return !!variants?.reverse;
}
