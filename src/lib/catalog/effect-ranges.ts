import type { EffectProfile } from "./rarity";

/**
 * Finishes for numbered ranges of cards that TCGdex lists without a rarity (mostly the secret
 * cards after the official set size). Read off the card images on contact sheets (2026-10-31).
 * Single-card corrections belong in card_effect_overrides (admin), not here.
 */
type Range = [from: number, to: number, profile: EffectProfile];

const AR = "illustration-rare";
const SR = "full-art-texture";
const SAR = "illustration-rare";
const HR = "rainbow";
const UR = "gold";

export const EFFECT_RANGES: Record<string, Range[]> = {
  // Sword & Shield: SR, HR (rainbow), UR (gold)
  S9: [
    [101, 116, SR],
    [117, 124, HR],
    [125, 127, UR],
  ],
  S9a: [
    [68, 73, AR],
    [74, 84, SR],
    [85, 90, HR],
    [91, 93, UR],
  ],
  S12: [
    [99, 114, SR],
    [115, 122, HR],
    [123, 125, UR],
  ],
  // Scarlet & Violet: AR, SR, SAR, UR
  SV1S: [
    [79, 90, AR],
    [91, 100, SR],
    [101, 105, SAR],
    [106, 108, UR],
  ],
  SV1a: [
    [74, 85, AR],
    [86, 95, SR],
    [96, 100, SAR],
    [101, 103, UR],
  ],
  SV2D: [
    [72, 83, AR],
    [84, 93, SR],
    [94, 96, SAR],
    [97, 99, UR],
  ],
  SV2P: [
    [72, 83, AR],
    [84, 93, SR],
    [94, 96, SAR],
    [97, 99, UR],
  ],
  SV3: [
    [109, 120, AR],
    [121, 132, SR],
    [133, 138, SAR],
    [139, 141, UR],
  ],
  SV3a: [
    [63, 74, AR],
    [75, 84, SR],
    [85, 89, SAR],
    [90, 92, UR],
  ],
  SV4K: [
    [67, 78, AR],
    [79, 87, SR],
    [88, 92, SAR],
    [93, 95, UR],
  ],
  SV4M: [
    [67, 78, AR],
    [79, 87, SR],
    [88, 92, SAR],
    [93, 95, UR],
  ],
  SV5a: [
    [67, 78, AR],
    [79, 88, SR],
    [89, 93, SAR],
    [94, 96, UR],
  ],
  // Shiny Treasure ex: shiny (S) and shiny ex (SSR), then AR, SR, SAR, UR
  SV4a: [
    [191, 337, "shiny"],
    [338, 341, AR],
    [342, 346, SR],
    [347, 354, SAR],
    [355, 360, UR],
  ],
};

export function effectForRange(setId: string, localId: string): EffectProfile | null {
  const number = Number.parseInt(localId, 10);
  if (!Number.isFinite(number)) return null;
  return EFFECT_RANGES[setId]?.find(([from, to]) => number >= from && number <= to)?.[2] ?? null;
}
