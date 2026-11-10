/**
 * Facts about each Pokémon species from PokéAPI's open data (docs/decisions.md 036): category,
 * types, generation, height, weight and whether it is legendary or mythical. Only plain facts: no
 * Pokédex entries, which are The Pokémon Company's writing. The data is fetched once into
 * data/pokemon-facts.json by `npm run pokemon:facts` (scripts/pokemon-facts.ts), so pages never
 * depend on PokéAPI being up.
 */
import facts from "../../../data/pokemon-facts.json";

export type PokemonFacts = {
  /** "Mouse Pokémon". */
  category: string | null;
  /** In slot order: ["Electric"], ["Grass", "Poison"]. */
  types: string[];
  /** Roman numeral: "I" for Red and Blue. */
  generation: string | null;
  /** Metres. */
  heightM: number | null;
  /** Kilograms. */
  weightKg: number | null;
  legendary: boolean;
  mythical: boolean;
};

const byDex = facts as unknown as Record<string, PokemonFacts>;

export function getPokemonFacts(dexId: number): PokemonFacts | null {
  return byDex[String(dexId)] ?? null;
}

const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

/** PokéAPI's generation number as a roman numeral; null outside the known range. */
export function romanGeneration(n: number): string | null {
  return ROMAN[n] || null;
}

/** "0.4 m" / "6 kg": one decimal at most, no trailing zero. */
export function formatMeasure(value: number, unit: "m" | "kg"): string {
  return `${Number(value.toFixed(1)).toLocaleString("en-US")} ${unit}`;
}
