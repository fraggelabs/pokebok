import { describe, expect, it } from "vitest";
import {
  cardCount,
  cardNumber,
  formatReleaseDate,
  newestSeriesFirst,
  printedNumber,
  setCardCount,
  setNeighbours,
} from "./display";
import { cardImageSrcSet, cardImageUrl, viaOurDomain } from "./images";

describe("setCardCount", () => {
  it("splits a set with secret cards", () => {
    expect(setCardCount(207, 165)).toBe("207 (165 + 42 secret)");
  });

  it("gives just the number without secret cards", () => {
    expect(setCardCount(70, 70)).toBe("70");
    expect(setCardCount(102, 102)).toBe("102");
  });

  it("gives just the number when the printed count is higher or unknown", () => {
    expect(setCardCount(34, 48)).toBe("34");
    expect(setCardCount(0, 160)).toBe("0");
    expect(setCardCount(12, null)).toBe("12");
  });
});

describe("setNeighbours", () => {
  const [a, b, c] = [{ id: "a" }, { id: "b" }, { id: "c" }];

  it("finds the cards either side, with nothing beyond the ends", () => {
    expect(setNeighbours([a, b, c], "b")).toEqual({ position: 2, total: 3, previous: a, next: c });
    expect(setNeighbours([a, b, c], "a")).toEqual({ position: 1, total: 3, previous: null, next: b });
    expect(setNeighbours([a, b, c], "c")).toEqual({ position: 3, total: 3, previous: b, next: null });
  });

  it("gives position 0 for a card that isn't in the list", () => {
    expect(setNeighbours([a, b], "x")).toEqual({ position: 0, total: 2, previous: null, next: null });
  });
});

describe("series order", () => {
  const series = (nameEn: string, ...dates: (string | null)[]) => ({
    nameEn,
    sets: dates.map((releaseDate, i) => ({
      id: `${nameEn}-${i}`,
      nameEn: `${nameEn} ${i}`,
      releaseDate,
      cardCount: 1,
      imageCount: 1,
      logoUrl: null,
    })),
  });

  it("puts the series with the latest set first, whatever order its sets are in", () => {
    const sorted = newestSeriesFirst([
      series("Sword & Shield", "2019-11-15", "2023-01-20"),
      series("Mega Evolution", "2026-09-16", "2025-09-25"),
      series("Scarlet & Violet", "2023-03-31", "2025-07-17"),
    ]);
    expect(sorted.map((s) => s.nameEn)).toEqual(["Mega Evolution", "Scarlet & Violet", "Sword & Shield"]);
  });

  it("puts series without a date last and doesn't change the given list", () => {
    const given = [series("No date", null), series("Base", "1999-01-09")];
    expect(newestSeriesFirst(given).map((s) => s.nameEn)).toEqual(["Base", "No date"]);
    expect(given[0].nameEn).toBe("No date");
  });
});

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

  it("shows TCGdex images through our domain and leaves other images alone", () => {
    expect(viaOurDomain(base)).toBe("/card-images/en/sv/sv03.5/199");
    expect(viaOurDomain("https://assets.tcgdex.net/en/me/me06/logo.webp")).toBe(
      "/card-images/en/me/me06/logo.webp",
    );
    expect(viaOurDomain("/brand/sets/me06.webp")).toBe("/brand/sets/me06.webp");
    expect(viaOurDomain("https://assets.tcgdex.net.evil.example/x")).toBe(
      "https://assets.tcgdex.net.evil.example/x",
    );
  });
});
