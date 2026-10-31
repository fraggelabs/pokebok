import { describe, expect, it } from "vitest";
import { cardCount, cardDisplayName, cardNumber, formatReleaseDate, isUntranslated } from "./display";
import { cardImageSrcSet, cardImageUrl } from "./images";

describe("card display", () => {
  it("prefers the English name and falls back to Japanese", () => {
    expect(cardDisplayName({ nameEn: "Charizard ex", nameJa: "リザードンex" })).toBe("Charizard ex");
    expect(cardDisplayName({ nameEn: null, nameJa: "ナンジャモ" })).toBe("ナンジャモ");
    expect(isUntranslated({ nameEn: null })).toBe(true);
  });

  it("pluralizes card counts", () => {
    expect(cardCount(1)).toBe("1 card");
    expect(cardCount(12)).toBe("12 cards");
    expect(cardCount(1, "Japanese")).toBe("1 Japanese card");
  });

  it("formats the printed card number", () => {
    expect(cardNumber({ setId: "SV2a", localId: "201" })).toBe("SV2a 201");
  });

  it("formats release dates independent of the server time zone", () => {
    expect(formatReleaseDate("2023-06-16")).toBe("June 16, 2023");
    expect(formatReleaseDate("2023-06-16", "year")).toBe("2023");
    expect(formatReleaseDate(null)).toBeNull();
    expect(formatReleaseDate("not-a-date")).toBeNull();
  });
});

describe("card images", () => {
  const base = "https://assets.tcgdex.net/ja/SV/SV2a/201";

  it("builds TCGdex image URLs", () => {
    expect(cardImageUrl(base, "high", "png")).toBe(`${base}/high.png`);
    expect(cardImageSrcSet(base)).toBe(`${base}/low.webp 245w, ${base}/high.webp 600w`);
  });
});
