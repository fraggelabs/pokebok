import { describe, expect, it } from "vitest";
import { cardmarketProductId, cardmarketUrl, withoutSharedProducts } from "./cardmarket";

describe("cardmarketProductId", () => {
  it("keeps a positive whole number", () => {
    expect(cardmarketProductId(483559)).toBe(483559);
  });

  it.each([[null], [undefined], [0], [-1], [1.5], ["483559"], [Number.NaN], [2_147_483_648]])(
    "rejects %s",
    (value) => {
      expect(cardmarketProductId(value)).toBeNull();
    },
  );
});

describe("withoutSharedProducts", () => {
  const prices = { trend: 131.01, avg30: 120, reverse_trend: 9, reverse_avg30: 8 };
  const none = { trend: null, avg30: null, reverse_trend: null, reverse_avg30: null };

  it("clears the id and prices on every card sharing an id, and keeps the rest", () => {
    const rows = [
      { card_id: "a", cardmarket_id: 1, ...prices },
      { card_id: "b", cardmarket_id: 1, ...prices },
      { card_id: "c", cardmarket_id: 2, ...prices },
      { card_id: "d", cardmarket_id: null, ...none },
      { card_id: "e", cardmarket_id: null, ...none },
    ];
    expect(withoutSharedProducts(rows)).toEqual([
      { card_id: "a", cardmarket_id: null, ...none },
      { card_id: "b", cardmarket_id: null, ...none },
      { card_id: "c", cardmarket_id: 2, ...prices },
      { card_id: "d", cardmarket_id: null, ...none },
      { card_id: "e", cardmarket_id: null, ...none },
    ]);
  });

  it("keeps other columns on a cleared card", () => {
    const rows = [
      { card_id: "a", cardmarket_id: 1, ...prices, source_updated_at: "2026-11-05" },
      { card_id: "b", cardmarket_id: 1, ...prices, source_updated_at: "2026-11-05" },
    ];
    expect(withoutSharedProducts(rows)[0]).toMatchObject({
      card_id: "a",
      source_updated_at: "2026-11-05",
    });
  });
});

describe("cardmarketUrl", () => {
  it("links to the product on Cardmarket", () => {
    expect(cardmarketUrl(483559)).toBe("https://www.cardmarket.com/en/Pokemon/Products?idProduct=483559");
  });
});
