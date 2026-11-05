/**
 * Refreshes estimated card values and exchange rates (nightly, .github/workflows/prices.yml).
 * Card prices are Cardmarket's price trend and 30-day average in euros as published by TCGdex
 * (one request per card, a few at a time); rates are the ECB's euro reference rates.
 *
 *   npm run prices:refresh                 every card (needs SUPABASE_SECRET_KEY)
 *   npm run prices:refresh -- --sets=sv03.5  only some sets
 */
import { createClient } from "@supabase/supabase-js";
import { fetchJson, mapPool, TCGDEX_API } from "../src/lib/import/tcgdex";
import { cardmarketProductId, withoutSharedProductIds } from "../src/lib/prices/cardmarket";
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
type PricedCard = { pricing?: { cardmarket?: Cardmarket | null } | null };

const PAGE = 1000;
const WRITE_BATCH = 500;

/** Rounds to cents; anything that isn't a positive amount becomes null. */
const amount = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.round(value * 100) / 100 : null;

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
  let priced = 0;
  const rows = await mapPool(ids, 4, async (id) => {
    // One failed card (after retries) shouldn't stop the run: it keeps yesterday's price.
    const card = await fetchJson<PricedCard>(`${TCGDEX_API}/cards/${encodeURIComponent(id)}`).catch(
      () => null,
    );
    if (++done % 1000 === 0) console.log(`  ${done}/${ids.length}`);
    const cm = card?.pricing?.cardmarket;
    if (!card) return null;
    const row = {
      card_id: id,
      cardmarket_id: cardmarketProductId(cm?.idProduct),
      trend: amount(cm?.trend),
      avg30: amount(cm?.avg30),
      reverse_trend: amount(cm?.["trend-holo"]),
      reverse_avg30: amount(cm?.["avg30-holo"]),
      source_updated_at: cm?.updated ?? null,
      updated_at: new Date().toISOString(),
    };
    if (row.trend || row.avg30) priced++;
    return row;
  });

  // With --sets, an id shared with a card outside those sets isn't noticed until the next full run.
  const fresh = withoutSharedProductIds(rows.filter((r): r is NonNullable<typeof r> => r !== null));
  for (let i = 0; i < fresh.length; i += WRITE_BATCH) {
    const { error } = await db.from("card_prices").upsert(fresh.slice(i, i + WRITE_BATCH));
    if (error) throw new Error(`card_prices: ${error.message}`);
  }
  const linked = fresh.filter((r) => r.cardmarket_id !== null).length;
  console.log(
    `Prices: ${fresh.length} cards checked, ${priced} with a value, ${linked} with a Cardmarket link`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
