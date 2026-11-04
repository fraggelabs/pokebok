import { describe, expect, it } from "vitest";
import {
  applyFilters,
  collectionHref,
  filterOptions,
  mergeNewestFirst,
  parseFilters,
  parseLocation,
  setPercent,
  setProgress,
  setSlots,
} from "./filters";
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

  it("lists a set with only wishlist cards at zero, after the sets the user owns cards from", () => {
    const wished = card({ id: "base-1", setId: "base", setNameEn: "Base", setCardCount: 102 });
    expect(setProgress(cards.slice(0, 1), [wished]).map((r) => [r.setId, r.owned])).toEqual([
      ["sv03.5", 1],
      ["base", 0],
    ]);
  });

  it("keeps percentages of a set within 100", () => {
    expect(setPercent(1, 3)).toBe(33);
    expect(setPercent(5, 4)).toBe(100);
    expect(setPercent(0, 0)).toBe(0);
  });

  it("merges owned and wishlist cards, newest first", () => {
    const older = card({ id: "a", addedAt: "2026-01-01T00:00:00Z" });
    const newer = card({ id: "b", addedAt: "2026-02-01T00:00:00Z" });
    expect(mergeNewestFirst([older], [newer]).map((c) => c.id)).toEqual(["b", "a"]);
  });
});

describe("the place on the collection page", () => {
  it("defaults to the owned cards", () => {
    expect(parseLocation({})).toEqual({ mode: "owned", setId: undefined, tab: "all" });
    expect(parseLocation({ view: "nonsense", show: "nonsense" })).toEqual({
      mode: "owned",
      setId: undefined,
      tab: "all",
    });
  });

  it("reads the view, the set and the tab", () => {
    expect(parseLocation({ view: "wishlist" }).mode).toBe("wishlist");
    expect(parseLocation({ view: "all" }).mode).toBe("all");
    expect(parseLocation({ set: "sv03.5", show: "missing" })).toMatchObject({
      setId: "sv03.5",
      tab: "missing",
    });
  });

  it("ignores an oversized set id", () => {
    expect(parseLocation({ set: "x".repeat(101) }).setId).toBeUndefined();
  });

  it("builds addresses that read back as the same place", () => {
    expect(collectionHref({ mode: "owned" })).toBe("/collection");
    expect(collectionHref({ mode: "wishlist" })).toBe("/collection?view=wishlist");
    expect(collectionHref({ setId: "sv03.5", tab: "all" })).toBe("/collection?set=sv03.5");
    const href = collectionHref({ setId: "sv03.5", tab: "missing", q: "mew ex" });
    expect(href).toBe("/collection?set=sv03.5&show=missing&q=mew+ex");
  });
});

describe("a set's slots", () => {
  const set = [
    { id: "s-1", setId: "s", localId: "1", nameEn: "Bulbasaur" },
    { id: "s-2", setId: "s", localId: "2", nameEn: "Ivysaur" },
    { id: "s-3", setId: "s", localId: "3", nameEn: "Venusaur" },
  ];
  const owned = new Set(["s-1"]);
  const wished = new Set(["s-2"]);
  const ids = (tab: Parameters<typeof setSlots>[3], q?: string) =>
    setSlots(set, owned, wished, tab, q).map((slot) => [slot.card.id, slot.status]);

  it("gives every card its status, in the set's order", () => {
    expect(ids("all")).toEqual([
      ["s-1", "owned"],
      ["s-2", "wishlist"],
      ["s-3", "missing"],
    ]);
  });

  it("narrows by tab and search", () => {
    expect(ids("owned")).toEqual([["s-1", "owned"]]);
    expect(ids("missing")).toEqual([["s-3", "missing"]]);
    expect(ids("wishlist")).toEqual([["s-2", "wishlist"]]);
    expect(ids("all", "venu")).toEqual([["s-3", "missing"]]);
    expect(ids("owned", "venu")).toEqual([]);
  });
});
