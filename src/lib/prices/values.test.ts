import { describe, expect, it } from "vitest";
import { estimatedValue, formatValue, isCurrency } from "./values";

describe("estimatedValue", () => {
  it("uses the trend, then the 30-day average", () => {
    expect(estimatedValue({ trend: 329.05, avg30: 334.45 })).toBe(329.05);
    expect(estimatedValue({ trend: 0, avg30: 1.5 })).toBe(1.5);
    expect(estimatedValue({ trend: null, avg30: null })).toBeNull();
    expect(estimatedValue(null)).toBeNull();
  });
});

describe("formatValue", () => {
  const rates = { USD: 1.1172, SEK: 10.978, JPY: 175.68 };

  it("shows euros as they are", () => {
    expect(formatValue(8.33, "EUR", rates)).toBe("€8.33");
    expect(formatValue(329.05, "EUR", rates)).toBe("€329");
  });

  it("converts with the rate and rounds larger amounts", () => {
    expect(formatValue(8.33, "USD", rates)).toBe("$9.31");
    expect(formatValue(329.05, "SEK", rates)).toBe("SEK 3,612"); // a non-breaking space
    expect(formatValue(8.33, "JPY", rates)).toBe("¥1,463");
  });

  it("falls back to euros without a rate", () => {
    expect(formatValue(8.33, "GBP", rates)).toBe("€8.33");
  });
});

describe("isCurrency", () => {
  it("accepts only the offered currencies", () => {
    expect(isCurrency("SEK")).toBe(true);
    expect(isCurrency("sek")).toBe(false);
    expect(isCurrency("XYZ")).toBe(false);
  });
});
