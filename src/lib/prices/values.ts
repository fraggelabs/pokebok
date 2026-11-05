/**
 * Estimated card values. Prices are stored in euros (Cardmarket via TCGdex) and shown in the
 * currency a user picks on their account page, converted with the ECB's euro reference rates.
 */

/** The currencies on offer; the database checks profiles.currency against the same list. */
export const CURRENCIES = [
  { code: "EUR", name: "Euro" },
  { code: "USD", name: "US dollar" },
  { code: "GBP", name: "British pound" },
  { code: "SEK", name: "Swedish krona" },
  { code: "NOK", name: "Norwegian krone" },
  { code: "DKK", name: "Danish krone" },
  { code: "CHF", name: "Swiss franc" },
  { code: "PLN", name: "Polish złoty" },
  { code: "CZK", name: "Czech koruna" },
  { code: "CAD", name: "Canadian dollar" },
  { code: "AUD", name: "Australian dollar" },
  { code: "JPY", name: "Japanese yen" },
] as const;

export type Currency = (typeof CURRENCIES)[number]["code"];

export const DEFAULT_CURRENCY: Currency = "EUR";

export function isCurrency(value: unknown): value is Currency {
  return CURRENCIES.some((c) => c.code === value);
}

/** Euro → currency rates; EUR itself is always 1. */
export type Rates = Partial<Record<Currency, number>>;

/**
 * A card's estimated value in euros: Cardmarket's price trend, or the 30-day average sale
 * price when there is no trend (a zero trend means too few sales). Null when neither is known.
 */
export function estimatedValue(price: { trend: number | null; avg30: number | null } | null): number | null {
  if (!price) return null;
  if (price.trend && price.trend > 0) return price.trend;
  if (price.avg30 && price.avg30 > 0) return price.avg30;
  return null;
}

export type ValueRange = { low: number; high: number };

/** The higher figure must be this many times the lower one, and at least this many euros. */
const RANGE_FACTOR = 2;
const RANGE_MIN_EUR = 1;

/**
 * A range to show instead of a single value, when the price trend and the 30-day average disagree
 * too much for either to stand alone. Cheap cards are left out, as a few cents apart says little.
 */
export function valueRange(price: { trend: number | null; avg30: number | null }): ValueRange | null {
  if (!price.trend || !price.avg30 || price.trend <= 0 || price.avg30 <= 0) return null;
  const low = Math.min(price.trend, price.avg30);
  const high = Math.max(price.trend, price.avg30);
  return high >= RANGE_MIN_EUR && high / low >= RANGE_FACTOR ? { low, high } : null;
}

export type ShownValue = { label: string; eur: number; range: ValueRange | null };

/**
 * What a card's page shows, one value per finish it was printed in. Cardmarket's reverse holo price
 * is published for every card, so it only counts when the card has such a print (reverseLabel set).
 */
export function shownValues(
  price: {
    trend: number | null;
    avg30: number | null;
    reverse_trend: number | null;
    reverse_avg30: number | null;
  },
  labels: { standard: string; reverse: string | null },
): ShownValue[] {
  const reverse = { trend: price.reverse_trend, avg30: price.reverse_avg30 };
  const finishes = [
    { label: labels.standard, figures: { trend: price.trend, avg30: price.avg30 } },
    ...(labels.reverse ? [{ label: labels.reverse, figures: reverse }] : []),
  ];
  return finishes.flatMap(({ label, figures }) => {
    const eur = estimatedValue(figures);
    return eur === null ? [] : [{ label, eur, range: valueRange(figures) }];
  });
}

/**
 * Formats a euro amount in the chosen currency ("€329.05", "SEK 3,612", "¥57,808"). Falls back
 * to euros when the rate is missing, so a value is never shown in the wrong unit.
 */
export function formatValue(eur: number, currency: Currency, rates: Rates): string {
  const rate = currency === "EUR" ? 1 : rates[currency];
  const [amount, unit] = rate ? [eur * rate, currency] : [eur, "EUR"];
  // Small amounts keep their cents; larger ones are rounded, as an estimate shouldn't look precise.
  const digits = amount < 100 && unit !== "JPY" ? 2 : 0;
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: unit,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
}
