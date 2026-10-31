import { describe, expect, it } from "vitest";
import { applyFilters, favoriteIllustrator, filterOptions, parseFilters, setProgress } from "./filters";
import type { CollectionCard } from "./queries";

function card(overrides: Partial<CollectionCard> & Pick<CollectionCard, "id">): CollectionCard {
  return {
    setId: "SV2a",
    localId: "001",
    nameEn: "Bulbasaur",
    nameJa: "フシギダネ",
    nameSource: "auto",
    imageBaseUrl: null,
    effectProfile: "none",
    addedAt: "2026-10-01T00:00:00Z",
    setNameEn: "Pokémon Card 151",
    setReleaseDate: "2023-06-16",
    setCardCount: 210,
    rarity: { code: "common", nameEn: "Common", sortOrder: 10 },
    illustrator: { name: "miki kudo", slug: "miki-kudo" },
    pokemon: [{ nameEn: "Bulbasaur", slug: "bulbasaur" }],
    ...overrides,
  };
}

const cards = [
  card({ id: "SV2a-001" }),
  card({
    id: "SV2a-201",
    localId: "201",
    nameEn: "Charizard ex",
    nameJa: "リザードンex",
    rarity: { code: "special-illustration-rare", nameEn: "Special Illustration Rare", sortOrder: 80 },
    pokemon: [{ nameEn: "Charizard", slug: "charizard" }],
  }),
  card({
    id: "S12a-262",
    setId: "S12a",
    localId: "262",
    nameEn: "Arceus VSTAR",
    nameJa: "アルセウスVSTAR",
    setNameEn: "VSTAR Universe",
    setReleaseDate: "2022-12-02",
    setCardCount: 262,
    illustrator: { name: "AKIRA EGAWA", slug: "akira-egawa" },
    pokemon: [{ nameEn: "Arceus", slug: "arceus" }],
  }),
];

describe("parseFilters", () => {
  it("reads single values and ignores oversized input", () => {
    expect(parseFilters({ set: "SV2a", q: ["a", "b"], rarity: "x".repeat(101), sort: "nonsense" })).toEqual({
      set: "SV2a",
      pokemon: undefined,
      illustrator: undefined,
      rarity: undefined,
      q: "a",
      sort: "recent",
    });
  });
});

describe("applyFilters", () => {
  it("filters by set, Pokémon, illustrator and rarity", () => {
    expect(applyFilters(cards, { set: "S12a" }).map((c) => c.id)).toEqual(["S12a-262"]);
    expect(applyFilters(cards, { pokemon: "charizard" }).map((c) => c.id)).toEqual(["SV2a-201"]);
    expect(applyFilters(cards, { illustrator: "miki-kudo" })).toHaveLength(2);
    expect(applyFilters(cards, { rarity: "special-illustration-rare" }).map((c) => c.id)).toEqual([
      "SV2a-201",
    ]);
  });

  it("searches English and Japanese names", () => {
    expect(applyFilters(cards, { q: "charizard" }).map((c) => c.id)).toEqual(["SV2a-201"]);
    expect(applyFilters(cards, { q: "りざーどん" }).map((c) => c.id)).toEqual(["SV2a-201"]);
  });

  it("sorts by set (newest set first, then card number)", () => {
    expect(applyFilters(cards, { sort: "set" }).map((c) => c.id)).toEqual([
      "SV2a-001",
      "SV2a-201",
      "S12a-262",
    ]);
  });
});

describe("statistics", () => {
  it("counts filter options", () => {
    expect(filterOptions(cards).sets[0]).toEqual({ value: "SV2a", label: "Pokémon Card 151", count: 2 });
  });

  it("computes set progress", () => {
    expect(setProgress(cards)).toEqual([
      { setId: "SV2a", name: "Pokémon Card 151", owned: 2, total: 210 },
      { setId: "S12a", name: "VSTAR Universe", owned: 1, total: 262 },
    ]);
  });

  it("finds a favorite illustrator only when there is a pattern", () => {
    expect(favoriteIllustrator(cards)).toEqual({ name: "miki kudo", slug: "miki-kudo", count: 2 });
    expect(favoriteIllustrator(cards.slice(2))).toBeNull();
  });
});
