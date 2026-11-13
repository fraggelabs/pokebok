import { describe, expect, it } from "vitest";
import { findChangedSets, findSetsGainingLogo, planBatch } from "./daily-sync";
import {
  assignIllustratorSlugs,
  fetchCardDetails,
  fetchSetList,
  fetchSets,
  findMissingImages,
  TCGDEX_API,
  type FetchJson,
  type TcgdexSet,
} from "./tcgdex";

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

describe("findSetsGainingLogo", () => {
  const withLogo = (id: string) => ({
    ...set(id, "2026-01-01", 1, 1),
    logo: `https://assets.example/${id}/logo`,
  });

  it("finds sets stored without a logo that TCGdex now lists one for", () => {
    const remote = [withLogo("A"), withLogo("B"), set("C", "2026-01-01", 1, 1), withLogo("D")];
    const local = [
      { id: "A", card_count_listed: 1, card_count_with_image: 1, logo_url: null },
      { id: "B", card_count_listed: 1, card_count_with_image: 1, logo_url: "https://assets.example/B/logo" },
      { id: "C", card_count_listed: 1, card_count_with_image: 1, logo_url: null },
    ];
    // A gains one; B has it already; C still has none at TCGdex; D is a new set the import takes.
    expect(findSetsGainingLogo(remote, local, new Set()).map((s) => s.id)).toEqual(["A"]);
  });

  it("leaves out sets imported in the same run (they get their logo there)", () => {
    const local = [{ id: "A", card_count_listed: 1, card_count_with_image: 1, logo_url: null }];
    expect(findSetsGainingLogo([withLogo("A")], local, new Set(["A"]))).toEqual([]);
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

describe("gallery images", () => {
  const gallery = {
    id: "swsh10tg",
    name: "Astral Radiance Trainer Gallery",
    serie: { id: "swsh", name: "Sword & Shield" },
    cards: [
      { id: "swsh10tg-TG01", localId: "TG01", name: "Abomasnow" },
      { id: "swsh10tg-TG02", localId: "TG02", name: "Flapple", image: "https://listed/TG02" },
    ],
  };
  const responses: Record<string, unknown> = {
    [`${TCGDEX_API}/sets/swsh10tg`]: gallery,
    [`${TCGDEX_API}/sets/swsh10`]: { ...gallery, id: "swsh10", cards: [gallery.cards[0]] },
    [`${TCGDEX_API}/cards/swsh10tg-TG01`]: { id: "swsh10tg-TG01", localId: "TG01" },
    [`${TCGDEX_API}/cards/swsh10tg-TG02`]: { id: "swsh10tg-TG02", localId: "TG02" },
  };
  const get = (async (url: string) => responses[url] ?? null) as FetchJson;
  const expected = "https://assets.tcgdex.net/en/swsh/swsh10/TG01";

  it("points cards without a listed image at the set they were printed in", async () => {
    const [set] = await fetchSets(get, ["swsh10tg"]);
    expect(set.cards.map((c) => c.image)).toEqual([expected, "https://listed/TG02"]);

    const details = await fetchCardDetails(get, [set]);
    expect(details.map((d) => d.card?.image)).toEqual([expected, "https://listed/TG02"]);
  });

  it("leaves other sets alone", async () => {
    const [set] = await fetchSets(get, ["swsh10"]);
    expect(set.cards[0].image).toBeUndefined();
  });
});

describe("findMissingImages", () => {
  it("reports cards whose listed image is not served", async () => {
    const card = (id: string, image?: string) => ({
      card: { id, localId: id, name: "Mew", category: "Pokemon" as const, image },
    });
    const missing = await findMissingImages(
      [card("30th-R", "https://img/R"), card("30th-001", "https://img/001"), card("tk-1"), { card: null }],
      async (url) => url !== "https://img/R",
    );
    expect([...missing]).toEqual(["30th-R"]);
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
