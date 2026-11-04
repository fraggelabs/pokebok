import { describe, expect, it } from "vitest";
import { applyFilters, favoriteIllustrator, filterOptions, parseFilters, setProgress } from "./filters";
import type { CollectionCard } from "./queries";

function card(overrides: Partial<CollectionCard> & Pick<CollectionCard, "id">): CollectionCard {
  return {
    setId: "sv03.5",
    localId: "001",
    nameEn: "Bulbasaur",
    imageBaseUrl: null,
    effectProfile: "none",
    stage: "Basic",
    rarityCode: "common",
    addedAt: "2026-10-01T00:00:00Z",
    setNameEn: "151",
    setReleaseDate: "2023-09-22",
    setCardCount: 207,
    setLogoUrl: null,
    rarity: { code: "common", nameEn: "Common", sortOrder: 10 },
    illustrator: { name: "miki kudo", slug: "miki-kudo" },
    pokemon: [{ nameEn: "Bulbasaur", slug: "bulbasaur" }],
    ...overrides,
  };
}

const cards = [
  card({ id: "sv03.5-001" }),
  card({
    id: "sv03.5-199",
    localId: "199",
    nameEn: "Charizard ex",
    rarity: { code: "special-illustration-rare", nameEn: "Special Illustration Rare", sortOrder: 80 },
    pokemon: [{ nameEn: "Charizard", slug: "charizard" }],
  }),
  card({
    id: "swsh9-176",
    setId: "swsh9",
    localId: "176",
    nameEn: "Arceus VSTAR",
    setNameEn: "Brilliant Stars",
    setReleaseDate: "2022-02-25",
    setCardCount: 186,
    illustrator: { name: "AKIRA EGAWA", slug: "akira-egawa" },
    pokemon: [{ nameEn: "Arceus", slug: "arceus" }],
  }),
];

describe("parseFilters", () => {
  it("reads single values and ignores oversized input", () => {
    expect(parseFilters({ set: "sv03.5", q: ["a", "b"], rarity: "x".repeat(101), sort: "nonsense" })).toEqual(
      {
        set: "sv03.5",
        pokemon: undefined,
        illustrator: undefined,
        rarity: undefined,
        q: "a",
        sort: "recent",
      },
    );
  });
});

describe("applyFilters", () => {
  it("filters by set, Pokémon, illustrator and rarity", () => {
    expect(applyFilters(cards, { set: "swsh9" }).map((c) => c.id)).toEqual(["swsh9-176"]);
    expect(applyFilters(cards, { pokemon: "charizard" }).map((c) => c.id)).toEqual(["sv03.5-199"]);
    expect(applyFilters(cards, { illustrator: "miki-kudo" })).toHaveLength(2);
    expect(applyFilters(cards, { rarity: "special-illustration-rare" }).map((c) => c.id)).toEqual([
      "sv03.5-199",
    ]);
  });

  it("searches names, sets and numbers", () => {
    expect(applyFilters(cards, { q: "charizard" }).map((c) => c.id)).toEqual(["sv03.5-199"]);
    expect(applyFilters(cards, { q: "brilliant" }).map((c) => c.id)).toEqual(["swsh9-176"]);
  });

  it("sorts by set (newest set first, then card number)", () => {
    expect(applyFilters(cards, { sort: "set" }).map((c) => c.id)).toEqual([
      "sv03.5-001",
      "sv03.5-199",
      "swsh9-176",
    ]);
  });
});

describe("statistics", () => {
  it("counts filter options", () => {
    expect(filterOptions(cards).sets[0]).toEqual({ value: "sv03.5", label: "151", count: 2 });
  });

  it("computes set progress", () => {
    expect(setProgress(cards)).toEqual([
      { setId: "sv03.5", name: "151", logoUrl: null, owned: 2, total: 207 },
      { setId: "swsh9", name: "Brilliant Stars", logoUrl: null, owned: 1, total: 186 },
    ]);
  });

  it("finds a favorite illustrator only when there is a pattern", () => {
    expect(favoriteIllustrator(cards)).toEqual({ name: "miki kudo", slug: "miki-kudo", count: 2 });
    expect(favoriteIllustrator(cards.slice(2))).toBeNull();
  });
});
