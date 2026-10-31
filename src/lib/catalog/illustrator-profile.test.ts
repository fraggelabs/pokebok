import { describe, expect, it } from "vitest";
import { describeIllustrator, type IllustratorCardFacts } from "./illustrator-profile";

const card = (overrides: Partial<IllustratorCardFacts> = {}): IllustratorCardFacts => ({
  year: 2023,
  series: "Scarlet & Violet",
  rarityCode: "common",
  pokemon: ["Pikachu"],
  ...overrides,
});

describe("describeIllustrator", () => {
  it("summarizes span, main era, favorite Pokémon and highlight rarities", () => {
    const cards = [
      card({ year: 2016, series: "Sun & Moon", pokemon: ["Charizard"] }),
      card({ pokemon: ["Charizard"], rarityCode: "special-illustration-rare" }),
      card({ year: 2026 }),
      card({ rarityCode: "illustration-rare" }),
      card({ rarityCode: "illustration-rare", pokemon: [] }),
    ];
    expect(describeIllustrator("miki kudo", cards)).toBe(
      "miki kudo has illustrated 5 cards in our catalog from 2016 to 2026, most of them in the Scarlet & Violet era. " +
        "Most drawn: Charizard and Pikachu. " +
        "Their work includes 1 Special Illustration Rare and 2 Illustration Rares.",
    );
  });

  it("only names a main era when it covers enough of the work", () => {
    const eras = ["Gym", "Gym", "Base", "Base", "EX", "Neo", "Sun & Moon", "Diamond & Pearl"];
    const spread = eras.map((series) => card({ series, pokemon: [] }));
    expect(describeIllustrator("Ken Sugimori", spread)).toBe(
      "Ken Sugimori has illustrated 8 cards in our catalog in 2023, many of them in the Base era.",
    );
    const wide = ["Gym", "Base", "EX", "Neo", "Sun & Moon"].map((series) => card({ series, pokemon: [] }));
    expect(describeIllustrator("Ken Sugimori", wide)).toBe(
      "Ken Sugimori has illustrated 5 cards in our catalog in 2023.",
    );
  });

  it("keeps it short when there is little to say", () => {
    expect(describeIllustrator("Someone", [card({ pokemon: ["Eevee"] })])).toBe(
      "Someone has illustrated 1 card in our catalog in 2023, all in the Scarlet & Violet era.",
    );
    expect(describeIllustrator("Nobody", [])).toBeNull();
  });
});
