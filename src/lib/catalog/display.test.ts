import { describe, expect, it } from "vitest";
import { cardCount, cardNumber, formatReleaseDate, printedNumber } from "./display";
import { cardImageSrcSet, cardImageUrl } from "./images";

describe("card display", () => {
  it("pluralizes card counts", () => {
    expect(cardCount(1)).toBe("1 card");
    expect(cardCount(12)).toBe("12 cards");
    expect(cardCount(6164)).toBe("6,164 cards");
    expect(cardCount(1, "holo")).toBe("1 holo card");
  });

  it("formats card numbers", () => {
    expect(cardNumber({ setId: "sv03.5", localId: "199" })).toBe("sv03.5 199");
    expect(printedNumber("199", 165)).toBe("199/165");
    expect(printedNumber("TG05", 195)).toBe("TG05");
    expect(printedNumber("SWSH001", null)).toBe("SWSH001");
  });

  it("formats release dates independent of the server time zone", () => {
    expect(formatReleaseDate("2023-06-16")).toBe("June 16, 2023");
    expect(formatReleaseDate("2023-06-16", "year")).toBe("2023");
    expect(formatReleaseDate(null)).toBeNull();
    expect(formatReleaseDate("not-a-date")).toBeNull();
  });
});

describe("card images", () => {
  const base = "https://assets.tcgdex.net/en/sv/sv03.5/199";

  it("builds TCGdex image URLs", () => {
    expect(cardImageUrl(base, "high", "png")).toBe(`${base}/high.png`);
    expect(cardImageSrcSet(base)).toBe(`${base}/low.webp 245w, ${base}/high.webp 600w`);
  });
});
