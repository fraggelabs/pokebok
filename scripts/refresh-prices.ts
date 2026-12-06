/**
 * Refreshes estimated card values and exchange rates (automated nightly from the private
 * `pokebok-ops` repository).
 * Card prices are Cardmarket's price trend and 30-day average in euros as published by TCGdex
 * (one request per card, a few at a time); rates are the ECB's euro reference rates.
 *
 *   npm run prices:refresh                 every card (needs SUPABASE_SECRET_KEY)
 *   npm run prices:refresh -- --sets=sv03.5  only some sets
 */
import { createClient } from "@supabase/supabase-js";
import { fetchJson, mapPool, TCGDEX_API } from "../src/lib/import/tcgdex";
import {
  cardmarketProductId,
  withoutMismatchedProducts,
  withoutSharedProducts,
} from "../src/lib/prices/cardmarket";
import { CURRENCIES } from "../src/lib/prices/values";

// The "-holo" figures are Cardmarket's reverse holo prices. They are published for every card, also
// those without a reverse holo print, so the card page decides whether to show them.
type Cardmarket = {
  updated?: string;
  idProduct?: number | null;
  trend?: number | null;
  avg30?: number | null;
  "trend-holo"?: number | null;
  "avg30-holo"?: number | null;
};
type PricedCard = { name?: string; pricing?: { cardmarket?: Cardmarket | null } | null };

const PRODUCT_LIST = "https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_6.json";

const PAGE = 1000;
const WRITE_BATCH = 500;

/** Rounds to cents; anything that isn't a positive amount becomes null. */
const amount = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.round(value * 100) / 100 : null;

/**
 * Cardmarket's list of Pokémon singles (the same daily data it offers for its price guide). Without
 * it no id can be checked, so the job stops and yesterday's prices stay.
 */
async function loadCardmarketProducts(): Promise<Map<number, string>> {
  const list = await fetchJson<{ products?: { idProduct: number; name: string }[] }>(PRODUCT_LIST);
  if (!list?.products?.length) throw new Error("Cardmarket's product list is unavailable");
  return new Map(list.products.map((p) => [p.idProduct, p.name]));
}

async function main() {
  const onlySets = process.argv
    .find((a) => a.startsWith("--sets="))
    ?.slice("--sets=".length)
    .split(",");
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });

  // Exchange rates first: small, and useful even if the card run is cut short.
  const ecb = await fetchJson<{ rates: Record<string, number> }>(
    "https://api.frankfurter.dev/v1/latest?base=EUR",
  );
  if (!ecb) throw new Error("Exchange rates unavailable");
  const rates = CURRENCIES.filter((c) => c.code !== "EUR" && ecb.rates[c.code] > 0).map((c) => ({
    currency: c.code,
    per_eur: ecb.rates[c.code],
    updated_at: new Date().toISOString(),
  }));
  const { error: ratesError } = await db.from("exchange_rates").upsert(rates);
  if (ratesError) throw new Error(`exchange_rates: ${ratesError.message}`);
  console.log(`Exchange rates: ${rates.length}`);

  const ids: string[] = [];
  for (let from = 0; ; from += PAGE) {
    let query = db
      .from("cards")
      .select("id")
      .order("id")
      .range(from, from + PAGE - 1);
    if (onlySets) query = query.in("set_id", onlySets);
    const { data, error } = await query;
    if (error) throw new Error(`cards: ${error.message}`);
    ids.push(...data.map((c) => c.id));
    if (data.length < PAGE) break;
  }
  console.log(`Cards: ${ids.length}`);

  let done = 0;
  const rows = await mapPool(ids, 4, async (id) => {
    // One failed card (after retries) shouldn't stop the run: it keeps yesterday's price.
    const card = await fetchJson<PricedCard>(`${TCGDEX_API}/cards/${encodeURIComponent(id)}`).catch(
      () => null,
    );
    if (++done % 1000 === 0) console.log(`  ${done}/${ids.length}`);
    const cm = card?.pricing?.cardmarket;
    if (!card) return null;
    return {
      name: card.name ?? "",
      card_id: id,
      cardmarket_id: cardmarketProductId(cm?.idProduct),
      trend: amount(cm?.trend),
      avg30: amount(cm?.avg30),
      reverse_trend: amount(cm?.["trend-holo"]),
      reverse_avg30: amount(cm?.["avg30-holo"]),
      source_updated_at: cm?.updated ?? null,
      updated_at: new Date().toISOString(),
    };
  });

  // With --sets, an id shared with a card outside those sets isn't noticed until the next full run.
  const unshared = withoutSharedProducts(rows.filter((r): r is NonNullable<typeof r> => r !== null));
  const products = await loadCardmarketProducts();
  const fresh = withoutMismatchedProducts(unshared, products).map(({ name: _name, ...row }) => row);
  const mismatched = unshared.filter((r) => r.cardmarket_id !== null).length;
  console.log(
    `Cardmarket names: ${mismatched - fresh.filter((r) => r.cardmarket_id !== null).length} ids cleared`,
  );
  for (let i = 0; i < fresh.length; i += WRITE_BATCH) {
    const { error } = await db.from("card_prices").upsert(fresh.slice(i, i + WRITE_BATCH));
    if (error) throw new Error(`card_prices: ${error.message}`);
  }
  const priced = fresh.filter((r) => r.trend || r.avg30).length;
  const linked = fresh.filter((r) => r.cardmarket_id !== null).length;
  console.log(
    `Prices: ${fresh.length} cards checked, ${priced} with a value, ${linked} with a Cardmarket link`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
