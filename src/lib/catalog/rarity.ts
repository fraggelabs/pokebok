/**
 * Maps TCGdex rarity strings to our rarity codes, display names and default
 * holo effect profiles (refined per series in effects.ts). Unknown rarities
 * get a slug code and no effect, and are reported by the import.
 */

export type EffectProfile =
  | "none"
  | "holo-classic"
  | "reverse-holo"
  | "holo-full"
  | "cosmos"
  | "full-art-texture"
  | "rainbow"
  | "gold"
  | "illustration-rare"
  | "shiny"
  | "ace-spec";

export type Rarity = { code: string; nameEn: string; sortOrder: number; effectProfile: EffectProfile };

const KNOWN: Record<string, Omit<Rarity, "code">> = {
  common: { nameEn: "Common", sortOrder: 10, effectProfile: "none" },
  uncommon: { nameEn: "Uncommon", sortOrder: 20, effectProfile: "none" },
  rare: { nameEn: "Rare", sortOrder: 30, effectProfile: "none" },
  "holo-rare": { nameEn: "Holo Rare", sortOrder: 40, effectProfile: "holo-classic" },
  "rare-holo": { nameEn: "Holo Rare", sortOrder: 40, effectProfile: "holo-classic" },
  "rare-holo-lv-x": { nameEn: "Rare Holo LV.X", sortOrder: 42, effectProfile: "holo-classic" },
  "rare-prime": { nameEn: "Rare PRIME", sortOrder: 43, effectProfile: "holo-classic" },
  legend: { nameEn: "LEGEND", sortOrder: 44, effectProfile: "holo-classic" },
  "pikachu-rare": { nameEn: "Pikachu Rare", sortOrder: 46, effectProfile: "holo-classic" },
  "holo-rare-v": { nameEn: "Holo Rare V", sortOrder: 47, effectProfile: "holo-full" },
  "holo-rare-vmax": { nameEn: "Holo Rare VMAX", sortOrder: 48, effectProfile: "holo-full" },
  "holo-rare-vstar": { nameEn: "Holo Rare VSTAR", sortOrder: 49, effectProfile: "holo-full" },
  "double-rare": { nameEn: "Double Rare", sortOrder: 50, effectProfile: "holo-full" },
  "mega-attack-rare": { nameEn: "Mega Attack Rare", sortOrder: 52, effectProfile: "holo-full" },
  "illustration-rare": { nameEn: "Illustration Rare", sortOrder: 65, effectProfile: "illustration-rare" },
  "full-art-trainer": { nameEn: "Full Art Trainer", sortOrder: 68, effectProfile: "full-art-texture" },
  "ultra-rare": { nameEn: "Ultra Rare", sortOrder: 70, effectProfile: "full-art-texture" },
  "special-illustration-rare": {
    nameEn: "Special Illustration Rare",
    sortOrder: 80,
    effectProfile: "illustration-rare",
  },
  "shiny-rare": { nameEn: "Shiny Rare", sortOrder: 82, effectProfile: "shiny" },
  "shiny-rare-v": { nameEn: "Shiny Rare V", sortOrder: 83, effectProfile: "shiny" },
  "shiny-rare-vmax": { nameEn: "Shiny Rare VMAX", sortOrder: 83, effectProfile: "shiny" },
  "shiny-ultra-rare": { nameEn: "Shiny Ultra Rare", sortOrder: 84, effectProfile: "shiny" },
  "secret-rare": { nameEn: "Secret Rare", sortOrder: 86, effectProfile: "rainbow" },
  "hyper-rare": { nameEn: "Hyper Rare", sortOrder: 90, effectProfile: "gold" },
  "mega-hyper-rare": { nameEn: "Mega Hyper Rare", sortOrder: 92, effectProfile: "gold" },
  "ace-spec-rare": { nameEn: "ACE SPEC Rare", sortOrder: 88, effectProfile: "ace-spec" },
  "radiant-rare": { nameEn: "Radiant Rare", sortOrder: 78, effectProfile: "cosmos" },
  "amazing-rare": { nameEn: "Amazing Rare", sortOrder: 79, effectProfile: "rainbow" },
  promo: { nameEn: "Promo", sortOrder: 95, effectProfile: "none" },
  "classic-collection": { nameEn: "Classic Collection", sortOrder: 45, effectProfile: "holo-classic" },
  "black-white-rare": { nameEn: "Black White Rare", sortOrder: 89, effectProfile: "rainbow" },
  "futuristic-rare": { nameEn: "Futuristic Rare", sortOrder: 87, effectProfile: "rainbow" },
  "rgb-rare": { nameEn: "RGB Rare", sortOrder: 87, effectProfile: "rainbow" },
};

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Default effect for one of our rarity codes; null for codes we do not know. */
export function rarityEffect(code: string): EffectProfile | null {
  return KNOWN[code]?.effectProfile ?? null;
}

/** Returns null for missing rarities ("", "None"): unknown is stored as unknown, never guessed. */
export function mapRarity(tcgdexRarity: string | null | undefined): (Rarity & { known: boolean }) | null {
  if (!tcgdexRarity || tcgdexRarity.trim() === "" || tcgdexRarity === "None") return null;
  const code = slug(tcgdexRarity);
  const known = KNOWN[code];
  if (known) return { code: code === "rare-holo" ? "holo-rare" : code, ...known, known: true };
  return { code, nameEn: tcgdexRarity.trim(), sortOrder: 999, effectProfile: "none", known: false };
}
