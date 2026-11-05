import { describe, expect, it } from "vitest";
import { cardmarketProductId, cardmarketUrl, withoutSharedProductIds } from "./cardmarket";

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

describe("withoutSharedProductIds", () => {
  it("clears an id on every card that shares it and keeps the rest", () => {
    const rows = [
      { card_id: "a", cardmarket_id: 1 },
      { card_id: "b", cardmarket_id: 1 },
      { card_id: "c", cardmarket_id: 2 },
      { card_id: "d", cardmarket_id: null },
      { card_id: "e", cardmarket_id: null },
    ];
    expect(withoutSharedProductIds(rows)).toEqual([
      { card_id: "a", cardmarket_id: null },
      { card_id: "b", cardmarket_id: null },
      { card_id: "c", cardmarket_id: 2 },
      { card_id: "d", cardmarket_id: null },
      { card_id: "e", cardmarket_id: null },
    ]);
  });
});

describe("cardmarketUrl", () => {
  it("links to the product on Cardmarket", () => {
    expect(cardmarketUrl(483559)).toBe("https://www.cardmarket.com/en/Pokemon/Products?idProduct=483559");
  });
});
