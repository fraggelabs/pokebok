import { describe, expect, it } from "vitest";
import {
  cardmarketProductId,
  cardmarketUrl,
  productNameMatches,
  withoutMismatchedProducts,
  withoutSharedProducts,
} from "./cardmarket";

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

describe("productNameMatches", () => {
  it.each([
    ["Pikachu", "Pikachu [Gnaw | Thunder Jolt]"],
    ["Charizard ex", "Charizard ex [Brave Wing | Explosive Vortex]"],
    ["M Sceptile EX", "MSceptile EX [Jagged Saber]"],
    ["Impostor Professor Oak", "Imposter Professor Oak"],
    ["Prof. Oak's Research", "Professor Oak's Research"],
    ["Dialga G", "Dialga [G] Lv.79 [Deafen | Second Strike]"],
    ["Flabébé", "Flabebe [Flower Veil]"],
    ["Ho-Oh", "Ho-Oh [Fire Wing]"],
    ["Mr. Mime", "Mr. Mime [Barrier]"],
  ])("accepts %s as %s", (card, product) => {
    expect(productNameMatches(card, product)).toBe(true);
  });

  it.each([
    ["Golbat", "Fighting Energy"],
    ["Alolan Raichu", "Fighting Energy"],
    ["Togedemaru", "Fighting Energy"],
    ["Pikachu", ""],
  ])("rejects %s as %s", (card, product) => {
    expect(productNameMatches(card, product)).toBe(false);
  });
});

describe("withoutMismatchedProducts", () => {
  const prices = { trend: 0.14, avg30: 0.12, reverse_trend: 0.02, reverse_avg30: 0.03 };
  const none = { trend: null, avg30: null, reverse_trend: null, reverse_avg30: null };
  const products = new Map([
    [1, "Fighting Energy"],
    [2, "Pikachu [Gnaw]"],
  ]);

  it("clears the id and prices when the name doesn't match, and keeps a match", () => {
    const rows = [
      { card_id: "a", name: "Golbat", cardmarket_id: 1, ...prices },
      { card_id: "b", name: "Pikachu", cardmarket_id: 2, ...prices },
    ];
    expect(withoutMismatchedProducts(rows, products)).toEqual([
      { card_id: "a", name: "Golbat", cardmarket_id: null, ...none },
      { card_id: "b", name: "Pikachu", cardmarket_id: 2, ...prices },
    ]);
  });

  it("clears an id that isn't in the list", () => {
    const rows = [{ card_id: "a", name: "Pikachu", cardmarket_id: 99, ...prices }];
    expect(withoutMismatchedProducts(rows, products)[0]).toMatchObject({ cardmarket_id: null, trend: null });
  });

  it("leaves a card without an id as it is", () => {
    const rows = [{ card_id: "a", name: "Pikachu", cardmarket_id: null, ...prices }];
    expect(withoutMismatchedProducts(rows, products)[0]).toBe(rows[0]);
  });
});

describe("cardmarketUrl", () => {
  it("links to the product on Cardmarket", () => {
    expect(cardmarketUrl(483559)).toBe("https://www.cardmarket.com/en/Pokemon/Products?idProduct=483559");
  });
});
