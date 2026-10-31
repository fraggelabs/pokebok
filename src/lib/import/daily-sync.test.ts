import { describe, expect, it } from "vitest";
import { findChangedSets, planBatch } from "./daily-sync";
import { assignIllustratorSlugs, fetchSetList, TCGDEX_API, type FetchJson, type TcgdexSet } from "./tcgdex";

function set(id: string, releaseDate: string, cards: number, withImage: number): TcgdexSet {
  return {
    id,
    name: id,
    releaseDate,
    serie: { id: "SV", name: "SV" },
    cards: Array.from({ length: cards }, (_, i) => ({
      id: `${id}-${i}`,
      localId: String(i),
      name: "x",
      image: i < withImage ? "https://example/img" : undefined,
    })),
  };
}

describe("findChangedSets", () => {
  const local = [
    { id: "A", card_count_listed: 10, card_count_with_image: 10 },
    { id: "B", card_count_listed: 10, card_count_with_image: 0 },
  ];

  it("ignores unchanged sets and finds new cards, new images and new sets (newest first)", () => {
    const remote = [
      set("A", "2024-01-01", 10, 10),
      set("B", "2023-01-01", 10, 4),
      set("C", "2026-01-01", 5, 0),
    ];
    expect(findChangedSets(remote, local).map((s) => s.id)).toEqual(["C", "B"]);
  });

  it("reports nothing when everything matches", () => {
    expect(findChangedSets([set("A", "2024-01-01", 10, 10)], local)).toEqual([]);
  });
});

describe("planBatch", () => {
  const sets = [set("A", "2026", 100, 0), set("B", "2025", 80, 0), set("C", "2024", 50, 0)];

  it("takes whole sets up to the card budget and defers the rest", () => {
    const { now, later } = planBatch(sets, 190);
    expect(now.map((s) => s.id)).toEqual(["A", "B"]);
    expect(later.map((s) => s.id)).toEqual(["C"]);
  });

  it("always takes at least one set, even a large one", () => {
    expect(planBatch(sets, 10).now.map((s) => s.id)).toEqual(["A"]);
  });
});

describe("fetchSetList", () => {
  it("skips TCG Pocket sets and duplicate listings", async () => {
    const responses: Record<string, unknown> = {
      [`${TCGDEX_API}/sets`]: [
        { id: "sv03.5", name: "151" },
        { id: "A1", name: "Genetic Apex" },
        { id: "sv03.5", name: "151" },
        { id: "me03", name: "Perfect Order" },
      ],
      [`${TCGDEX_API}/series/tcgp`]: { sets: [{ id: "A1", name: "Genetic Apex" }] },
    };
    const get = (async (url: string) => responses[url] ?? null) as FetchJson;
    expect((await fetchSetList(get)).map((s) => s.id)).toEqual(["sv03.5", "me03"]);
  });
});

describe("assignIllustratorSlugs", () => {
  it("avoids existing slugs and duplicates within the batch", () => {
    const slugs = assignIllustratorSlugs(["Miki Kudo", "miki kudo", "Ryota Murayama"], ["miki-kudo"]);
    expect(slugs.get("Miki Kudo")).toBe("miki-kudo-2");
    expect(slugs.get("miki kudo")).toBe("miki-kudo-3");
    expect(slugs.get("Ryota Murayama")).toBe("ryota-murayama");
  });
});
