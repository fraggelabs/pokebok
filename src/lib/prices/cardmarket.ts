/** The largest value the database's integer column can hold. */
const MAX_PRODUCT_ID = 2_147_483_647;

/** A product id as published by TCGdex, or null if it isn't one we can store and link to. */
export function cardmarketProductId(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= MAX_PRODUCT_ID
    ? value
    : null;
}

type CardmarketFigures = {
  cardmarket_id: number | null;
  trend: number | null;
  avg30: number | null;
  reverse_trend: number | null;
  reverse_avg30: number | null;
};

/**
 * TCGdex gives some cards the same product id (Stonjourner and Stonjourner V, or the same number in
 * two sets), and with it the same prices, so at least one of them links to and shows another card.
 * We can't tell which one is right, so the id and the prices are cleared on all of those cards: no
 * value is better than a wrong one, and such cards also count as nothing in collection totals.
 */
export function withoutSharedProducts<T extends CardmarketFigures>(rows: T[]): T[] {
  const uses = new Map<number, number>();
  for (const { cardmarket_id: id } of rows) {
    if (id !== null) uses.set(id, (uses.get(id) ?? 0) + 1);
  }
  return rows.map((row) =>
    row.cardmarket_id !== null && uses.get(row.cardmarket_id)! > 1
      ? { ...row, cardmarket_id: null, trend: null, avg30: null, reverse_trend: null, reverse_avg30: null }
      : row,
  );
}

const IGNORED_WORDS = new Set(["the", "team", "dark", "light"]);

const plainName = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\[.*?\]|\(.*?\)/g, " ")
    .replace(/[^a-z0-9 ]/g, " ");

const nameWords = (name: string) =>
  plainName(name)
    .split(/\s+/)
    .filter((word) => word.length > 2 && !IGNORED_WORDS.has(word));

const joinedName = (name: string) => plainName(name).replace(/\s+/g, "");

/**
 * Whether a product on Cardmarket can be this card, going by their names. It allows for different
 * spellings ("M Sceptile EX" and "MSceptile EX", "Impostor" and "Imposter Professor Oak"), so it
 * catches a card pointing at another card ("Golbat" and "Fighting Energy"), not another print of
 * the same card.
 */
export function productNameMatches(cardName: string, productName: string): boolean {
  const card = joinedName(cardName);
  const product = joinedName(productName);
  if (!card || !product) return false;
  if (card.includes(product) || product.includes(card)) return true;
  const productWords = nameWords(productName);
  return nameWords(cardName).some((word) =>
    productWords.some((other) => other.startsWith(word) || word.startsWith(other)),
  );
}

/**
 * Clears the id and prices of cards whose id isn't a product of that name on Cardmarket, or isn't in
 * its list at all: TCGdex has given Golbat the id and prices of Fighting Energy. No value is better
 * than a wrong one.
 */
export function withoutMismatchedProducts<T extends CardmarketFigures & { name: string }>(
  rows: T[],
  products: ReadonlyMap<number, string>,
): T[] {
  return rows.map((row) => {
    if (row.cardmarket_id === null) return row;
    const product = products.get(row.cardmarket_id);
    return product !== undefined && productNameMatches(row.name, product)
      ? row
      : { ...row, cardmarket_id: null, trend: null, avg30: null, reverse_trend: null, reverse_avg30: null };
  });
}

/** Cardmarket redirects this address to the card's own page. */
export function cardmarketUrl(productId: number): string {
  return `https://www.cardmarket.com/en/Pokemon/Products?idProduct=${productId}`;
}
