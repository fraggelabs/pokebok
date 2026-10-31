import { effectForRange } from "./effect-ranges";
import { rarityEffect, type EffectProfile } from "./rarity";

export type { EffectProfile };

/**
 * Chooses the holographic effect profile for a card. TCGdex has no foil data, so the
 * profile is inferred from rarity, series and the variant flags, with per-series rules
 * where TCGdex rarity names do not match the Japanese finish. Admin overrides
 * (card_effect_overrides) win over everything here; the database applies them.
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

export function isEffectProfile(value: unknown): value is EffectProfile {
  return typeof value === "string" && (EFFECT_PROFILES as readonly string[]).includes(value);
}

export type EffectInput = {
  /** Our rarity code (cards.rarity_code), not the raw TCGdex string. */
  rarityCode: string | null;
  setId: string;
  seriesId: string;
  localId: string;
  officialCount: number | null;
  variants: Record<string, boolean> | null;
};

/** Rules where a TCGdex rarity means a different finish in a given Japanese series. */
const SERIES_RULES: Record<string, Partial<Record<string, EffectProfile>>> = {
  // Sword & Shield era: TCGdex calls the gold UR cards (e.g. S12a 259–262) "Secret Rare".
  S: { "secret-rare": "gold" },
};

export function resolveEffectProfile(card: EffectInput): EffectProfile {
  const code = card.rarityCode;
  const seriesRule = code ? SERIES_RULES[card.seriesId]?.[code] : undefined;
  if (seriesRule) return seriesRule;

  const fromRarity = code ? rarityEffect(code) : null;
  if (!fromRarity) {
    const fromRange = effectForRange(card.setId, card.localId);
    if (fromRange) return fromRange;
  }
  // Japanese "R" cards (and cards without a known rarity) follow the variant flags: holo or not.
  if (!fromRarity || code === "rare") {
    if (!card.variants?.holo) return "none";
    const number = Number.parseInt(card.localId, 10);
    // Numbered above the official set size: a secret card, usually a textured full art.
    if (!code && card.officialCount && number > card.officialCount) return "full-art-texture";
    return "holo-classic";
  }
  return fromRarity;
}

/** Whether the detail view can offer a reverse-holo version of a non-holo card. */
export function hasReverseVariant(variants: Record<string, boolean> | null): boolean {
  return !!variants?.reverse;
}
