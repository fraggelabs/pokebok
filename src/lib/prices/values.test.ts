import { describe, expect, it } from "vitest";
import { estimatedValue, formatValue, isCurrency, shownValues, valueRange } from "./values";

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

describe("shownValues", () => {
  const price = { trend: 4, avg30: 9, reverse_trend: 1, reverse_avg30: 1.1 };
  const labels = { standard: "No foil", reverse: "Reverse holo" };

  it("gives a value per finish, with a range only where the figures disagree", () => {
    expect(shownValues(price, labels)).toEqual([
      { label: "No foil", eur: 4, range: { low: 4, high: 9 } },
      { label: "Reverse holo", eur: 1, range: null },
    ]);
  });

  it("ignores the reverse holo price on a card without such a print", () => {
    expect(shownValues(price, { ...labels, reverse: null })).toHaveLength(1);
  });

  it("gives nothing without figures", () => {
    const none = { trend: null, avg30: null, reverse_trend: null, reverse_avg30: null };
    expect(shownValues(none, labels)).toEqual([]);
  });
});

describe("valueRange", () => {
  it("gives a range when the two figures are at least twice apart, whichever is higher", () => {
    expect(valueRange({ trend: 4.05, avg30: 9.44 })).toEqual({ low: 4.05, high: 9.44 });
    expect(valueRange({ trend: 40, avg30: 7 })).toEqual({ low: 7, high: 40 });
    expect(valueRange({ trend: 5, avg30: 10 })).toEqual({ low: 5, high: 10 });
  });

  it("gives no range when the figures are close", () => {
    expect(valueRange({ trend: 6, avg30: 10 })).toBeNull();
  });

  it("leaves out cheap cards", () => {
    expect(valueRange({ trend: 0.02, avg30: 0.9 })).toBeNull();
    expect(valueRange({ trend: 0.2, avg30: 1 })).toEqual({ low: 0.2, high: 1 });
  });

  it("needs both figures", () => {
    expect(valueRange({ trend: 5, avg30: null })).toBeNull();
    expect(valueRange({ trend: null, avg30: 5 })).toBeNull();
    expect(valueRange({ trend: 0, avg30: 5 })).toBeNull();
  });
});
