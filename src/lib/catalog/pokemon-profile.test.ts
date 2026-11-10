import { describe, expect, it } from "vitest";
import { describePokemon, type PokemonCardFacts } from "./pokemon-profile";
import { formatMeasure, getPokemonFacts, romanGeneration } from "./pokemon-facts";

const card = (overrides: Partial<PokemonCardFacts> = {}): PokemonCardFacts => ({
  year: 2023,
  rarityCode: "common",
  illustrator: "Atsuko Nishida",
  ...overrides,
});

describe("describePokemon", () => {
  it("summarizes the count, span, most frequent illustrators and showpieces", () => {
    const cards = [
      card({ year: 1999 }),
      card({ year: 2026, rarityCode: "special-illustration-rare" }),
      card({ illustrator: "Kagemaru Himeno" }),
      card({ illustrator: "Kagemaru Himeno", rarityCode: "illustration-rare" }),
      card({ illustrator: "miki kudo" }),
    ];
    expect(describePokemon("Pikachu", cards)).toBe(
      "Pikachu appears on 5 cards in our catalog from 1999 to 2026. " +
        "Drawn most often by Atsuko Nishida and Kagemaru Himeno. " +
        "Among them: 1 Special Illustration Rare and 1 Illustration Rare.",
    );
  });

  it("leaves out illustrators who drew it only once, and says nothing without cards", () => {
    expect(describePokemon("Mew", [card({ illustrator: "A" }), card({ illustrator: "B", year: 2023 })])).toBe(
      "Mew appears on 2 cards in our catalog in 2023.",
    );
    expect(describePokemon("Mew", [])).toBeNull();
  });
});

describe("Pokémon facts", () => {
  it("has PokéAPI's facts for every species, Pikachu included", () => {
    expect(getPokemonFacts(25)).toEqual({
      category: "Mouse Pokémon",
      types: ["Electric"],
      generation: "I",
      heightM: 0.4,
      weightKg: 6,
      legendary: false,
      mythical: false,
    });
    for (let dex = 1; dex <= 1025; dex++) expect(getPokemonFacts(dex), `#${dex}`).not.toBeNull();
  });

  it("formats generations and measures", () => {
    expect(romanGeneration(9)).toBe("IX");
    expect(romanGeneration(0)).toBeNull();
    expect(formatMeasure(6, "kg")).toBe("6 kg");
    expect(formatMeasure(0.4, "m")).toBe("0.4 m");
    expect(formatMeasure(999.9, "kg")).toBe("999.9 kg");
  });
});
