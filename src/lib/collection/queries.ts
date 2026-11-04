import "server-only";
import type { CardSummary } from "@/lib/catalog/queries";
import { DEFAULT_CURRENCY, formatValue, isCurrency, type Rates } from "@/lib/prices/values";
import { createClient } from "@/lib/supabase/server";

/** Per-user reads. Never cached: they depend on the session cookie, and RLS scopes them to the user. */

export type CollectionView = "owned" | "wishlist";

export type CollectionCard = CardSummary & {
  addedAt: string;
  setNameEn: string;
  setReleaseDate: string | null;
  setCardCount: number;
  setLogoUrl: string | null;
  rarity: { code: string; nameEn: string; sortOrder: number } | null;
  illustrator: { name: string; slug: string } | null;
  pokemon: { nameEn: string; slug: string }[];
};

const SELECT = `card_id, added_at,
  cards!inner(id, set_id, local_id, name_en, effect_profile, stage, rarity_code,
    card_images(base_url),
    sets(name_en, release_date, card_count_listed, logo_url),
    rarities(code, name_en, sort_order),
    illustrators(name, slug),
    card_pokemon(pokemon(name_en, slug)))`;

const PAGE = 1000;

export async function getSignedInUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims?.sub ?? null;
}

export async function getCollection(view: CollectionView): Promise<CollectionCard[]> {
  const supabase = await createClient();
  const table = view === "owned" ? "collection_items" : "wishlist_items";
  const cards: CollectionCard[] = [];

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from(table)
      .select(SELECT)
      .order("added_at", { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`Could not load ${view}: ${error.message}`);
    for (const row of data) {
      const c = row.cards;
      cards.push({
        id: c.id,
        setId: c.set_id,
        localId: c.local_id,
        nameEn: c.name_en,
        imageBaseUrl: c.card_images?.[0]?.base_url ?? null,
        effectProfile: c.effect_profile,
        stage: c.stage,
        rarityCode: c.rarity_code,
        addedAt: row.added_at,
        setNameEn: c.sets?.name_en ?? c.set_id,
        setReleaseDate: c.sets?.release_date ?? null,
        setCardCount: c.sets?.card_count_listed ?? 0,
        setLogoUrl: c.sets?.logo_url ?? null,
        rarity: c.rarities
          ? { code: c.rarities.code, nameEn: c.rarities.name_en, sortOrder: c.rarities.sort_order }
          : null,
        illustrator: c.illustrators,
        pokemon: c.card_pokemon
          .map((cp) => cp.pokemon)
          .filter((p): p is NonNullable<typeof p> => !!p)
          .map((p) => ({ nameEn: p.name_en, slug: p.slug })),
      });
    }
    if (data.length < PAGE) break;
  }
  return cards;
}

/** The newest cards of a view, for the overview (only what a card tile needs). */
export async function getPreview(view: CollectionView, limit: number): Promise<CardSummary[]> {
  const supabase = await createClient();
  const table = view === "owned" ? "collection_items" : "wishlist_items";
  const { data, error } = await supabase
    .from(table)
    .select(
      "cards!inner(id, set_id, local_id, name_en, effect_profile, stage, rarity_code, card_images(base_url))",
    )
    .order("added_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Could not load ${view}: ${error.message}`);
  return data.map(({ cards: c }) => ({
    id: c.id,
    setId: c.set_id,
    localId: c.local_id,
    nameEn: c.name_en,
    imageBaseUrl: c.card_images?.[0]?.base_url ?? null,
    effectProfile: c.effect_profile,
    stage: c.stage,
    rarityCode: c.rarity_code,
  }));
}

export async function getCounts(): Promise<{ owned: number; wishlist: number }> {
  const supabase = await createClient();
  const [owned, wishlist] = await Promise.all([
    supabase.from("collection_items").select("card_id", { count: "exact", head: true }),
    supabase.from("wishlist_items").select("card_id", { count: "exact", head: true }),
  ]);
  return { owned: owned.count ?? 0, wishlist: wishlist.count ?? 0 };
}

export type CollectionValue = { owned: string; wishlist: string | null; pricedOwned: number } | null;

/**
 * The estimated value of the user's collection and wishlist, formatted in their currency. Null
 * when nothing they own or want has a known value yet.
 */
export async function getCollectionValue(): Promise<CollectionValue> {
  const supabase = await createClient();
  const [{ data: sums, error }, { data: profile }, { data: rates }] = await Promise.all([
    supabase.rpc("my_collection_value"),
    supabase.from("profiles").select("currency").maybeSingle(),
    supabase.from("exchange_rates").select("currency, per_eur"),
  ]);
  if (error) throw new Error(`Could not load the collection's value: ${error.message}`);
  const row = sums?.[0];
  if (!row || (Number(row.owned_eur) <= 0 && Number(row.wishlist_eur) <= 0)) return null;
  const currency = isCurrency(profile?.currency) ? profile.currency : DEFAULT_CURRENCY;
  const perEur = Object.fromEntries((rates ?? []).map((r) => [r.currency, Number(r.per_eur)])) as Rates;
  return {
    owned: formatValue(Number(row.owned_eur), currency, perEur),
    wishlist: Number(row.wishlist_eur) > 0 ? formatValue(Number(row.wishlist_eur), currency, perEur) : null,
    pricedOwned: row.priced_owned,
  };
}
