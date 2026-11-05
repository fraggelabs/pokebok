/** The largest value the database's integer column can hold. */
const MAX_PRODUCT_ID = 2_147_483_647;

/** A product id as published by TCGdex, or null if it isn't one we can store and link to. */
export function cardmarketProductId(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= MAX_PRODUCT_ID
    ? value
    : null;
}

/**
 * TCGdex gives some cards the same product id (Stonjourner and Stonjourner V, or the same number in
 * two sets), so at least one of them would link to the wrong card. Such ids are cleared on all of
 * those cards: no link is better than a wrong one.
 */
export function withoutSharedProductIds<T extends { cardmarket_id: number | null }>(rows: T[]): T[] {
  const uses = new Map<number, number>();
  for (const { cardmarket_id: id } of rows) {
    if (id !== null) uses.set(id, (uses.get(id) ?? 0) + 1);
  }
  return rows.map((row) =>
    row.cardmarket_id !== null && uses.get(row.cardmarket_id)! > 1 ? { ...row, cardmarket_id: null } : row,
  );
}

/** Cardmarket redirects this address to the card's own page. */
export function cardmarketUrl(productId: number): string {
  return `https://www.cardmarket.com/en/Pokemon/Products?idProduct=${productId}`;
}
