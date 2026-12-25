import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { Database } from "@/lib/supabase/database.types";
import { weekIndex } from "@/lib/discovery/rotation";
import { pickShowpieces } from "./effects";
import { isCatalogId, isSlug } from "./keys";
import { retryOnTimeout } from "./retry";
import type { IllustratorCardFacts } from "./illustrator-profile";
import type { PokemonCardFacts } from "./pokemon-profile";
import type { EffectProfile } from "./rarity";

/**
 * Catalog reads. Everything here is public, cookie-free and cached ("catalog" tag), so pages
 * stay static; the import can refresh it by revalidating the tag.
 */

export type CardSummary = {
  id: string;
  setId: string;
  localId: string;
  nameEn: string;
  imageBaseUrl: string | null;
  effectProfile: EffectProfile;
  /** Basic, Stage1, Stage2…: evolved cards have a portrait the holo leaves out (holo/frame.ts). */
  stage: string | null;
  /** Decides how much of that portrait whole-card foil leaves out (holo/frame.ts). */
  rarityCode: string | null;
  /** Trainers print their artwork elsewhere than Pokémon (holo/frame.ts). */
  category: string;
};

const CARD_SUMMARY_SELECT =
  "id, set_id, local_id, name_en, effect_profile, stage, rarity_code, category, card_images(base_url)";

type CardSummaryRow = {
  id: string;
  set_id: string;
  local_id: string;
  name_en: string;
  effect_profile: EffectProfile;
  stage: string | null;
  rarity_code: string | null;
  category: string;
  card_images: { base_url: string }[] | null;
};

function toSummary(row: CardSummaryRow): CardSummary {
  return {
    id: row.id,
    setId: row.set_id,
    localId: row.local_id,
    nameEn: row.name_en,
    imageBaseUrl: row.card_images?.[0]?.base_url ?? null,
    effectProfile: row.effect_profile,
    stage: row.stage,
    rarityCode: row.rarity_code,
    category: row.category,
  };
}

function fail(context: string, error: { message: string }): never {
  throw new Error(`Catalog query failed (${context}): ${error.message}`);
}

// "max" (30 days revalidate, 1 year expire) for stable catalog pages: there are ~20,000 card
// pages and ~206 large set pages, and every regeneration counts against Vercel's ISR write quota.
// Imports and admin edits revalidate affected tags on demand ("catalog-lists", "set:<id>",
// "card:<id>", or the full "catalog" roll-up tag).
function cached(profile: "days" | "max" = "max", ...extraTags: string[]) {
  if (profile === "days") cacheLife("days");
  else cacheLife("max");
  cacheTag("catalog", ...extraTags);
}

// ---------- Sets ----------

export type SetSummary = {
  id: string;
  nameEn: string;
  releaseDate: string | null;
  cardCount: number;
  imageCount: number;
  /** The set's logo (TCGdex base URL, add .webp/.png); null when TCGdex has none. */
  logoUrl: string | null;
};

export type SeriesWithSets = { id: string; nameEn: string; sets: SetSummary[] };

const SET_SUMMARY_SELECT =
  "id, series_id, name_en, release_date, card_count_listed, card_count_with_image, logo_url";

type SetSummaryRow = {
  id: string;
  name_en: string;
  release_date: string | null;
  card_count_listed: number;
  card_count_with_image: number;
  logo_url: string | null;
};

function toSetSummary(set: SetSummaryRow): SetSummary {
  return {
    id: set.id,
    nameEn: set.name_en,
    releaseDate: set.release_date,
    cardCount: set.card_count_listed,
    imageCount: set.card_count_with_image,
    logoUrl: set.logo_url,
  };
}

export async function getSeriesWithSets(): Promise<SeriesWithSets[]> {
  "use cache";
  cached("max", "catalog-lists");
  const db = createPublicClient();
  const [series, sets] = await Promise.all([
    db.from("series").select("id, name_en"),
    db
      .from("sets")
      .select(SET_SUMMARY_SELECT)
      .order("release_date", { ascending: false, nullsFirst: false })
      .order("id", { ascending: false }),
  ]);
  if (series.error) fail("series", series.error);
  if (sets.error) fail("sets", sets.error);

  return series.data.map((s) => ({
    id: s.id,
    nameEn: s.name_en,
    sets: sets.data.filter((set) => set.series_id === s.id).map(toSetSummary),
  }));
}

/** The newest sets that have card images, newest first. */
export async function getLatestSets(limit = 12): Promise<SetSummary[]> {
  "use cache";
  cached("max", "catalog-lists");
  const { data, error } = await createPublicClient()
    .from("sets")
    .select(SET_SUMMARY_SELECT)
    .gt("card_count_with_image", 0)
    .order("release_date", { ascending: false, nullsFirst: false })
    .limit(limit);
  if (error) fail("latest sets", error);
  return data.map(toSetSummary);
}
export async function getSetIds(): Promise<string[]> {
  "use cache";
  cached("max", "catalog-lists");
  const { data, error } = await createPublicClient().from("sets").select("id");
  if (error) fail("set ids", error);
  return data.map((s) => s.id);
}

export type SetDetail = SetSummary & {
  series: { id: string; nameEn: string };
  officialCount: number | null;
  cards: CardSummary[];
};

export async function getSet(id: string): Promise<SetDetail | null> {
  "use cache";
  cached("max", `set:${id}`);
  if (!isCatalogId(id)) return null;
  const db = createPublicClient();
  const { data: set, error } = await db
    .from("sets")
    .select(
      "id, name_en, release_date, card_count_listed, card_count_with_image, card_count_official, logo_url, series(id, name_en)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) fail(`set ${id}`, error);
  if (!set) return null;

  const { data: cards, error: cardsError } = await db
    .from("cards")
    .select(CARD_SUMMARY_SELECT)
    .eq("set_id", id)
    .order("sort_number", { ascending: true, nullsFirst: false })
    .order("local_id");
  if (cardsError) fail(`cards of ${id}`, cardsError);

  const summaries = (cards as CardSummaryRow[]).map(toSummary);
  return {
    id: set.id,
    nameEn: set.name_en,
    releaseDate: set.release_date,
    cardCount: set.card_count_listed,
    imageCount: set.card_count_with_image,
    officialCount: set.card_count_official,
    logoUrl: set.logo_url,
    series: { id: set.series!.id, nameEn: set.series!.name_en },
    cards: summaries,
  };
}

// ---------- Cards ----------

export type CardDetail = CardSummary & {
  category: Database["public"]["Enums"]["card_category"];
  rarity: { code: string; nameEn: string; effectProfile: string } | null;
  illustrator: { name: string; slug: string } | null;
  set: {
    id: string;
    nameEn: string;
    logoUrl: string | null;
    releaseDate: string | null;
    officialCount: number | null;
  };
  series: { id: string; nameEn: string };
  pokemon: { dexId: number; nameEn: string; slug: string; evolvesFromDex: number | null }[];
  hp: number | null;
  types: string[] | null;
  regulationMark: string | null;
  variants: Record<string, boolean> | null;
};

export async function getCard(id: string): Promise<CardDetail | null> {
  "use cache";
  cached("max", `card:${id}`);
  if (!isCatalogId(id)) return null;
  const { data, error } = await createPublicClient()
    .from("cards")
    .select(
      `${CARD_SUMMARY_SELECT}, category, hp, types, regulation_mark, variants,
       rarities(code, name_en, effect_profile),
       illustrators(name, slug),
       sets(id, name_en, logo_url, release_date, card_count_official, series(id, name_en)),
       card_pokemon(pokemon(dex_id, name_en, slug, evolves_from_dex))`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) fail(`card ${id}`, error);
  if (!data) return null;

  const set = data.sets!;
  // Tag with its set so importing/updating one set refreshes only that set's cards.
  cacheTag(`set:${set.id}`);
  return {
    ...toSummary(data as unknown as CardSummaryRow),
    category: data.category,
    hp: data.hp,
    types: data.types,
    regulationMark: data.regulation_mark,
    variants: (data.variants as Record<string, boolean> | null) ?? null,
    rarity: data.rarities
      ? {
          code: data.rarities.code,
          nameEn: data.rarities.name_en,
          effectProfile: data.rarities.effect_profile,
        }
      : null,
    illustrator: data.illustrators,
    set: {
      id: set.id,
      nameEn: set.name_en,
      logoUrl: set.logo_url,
      releaseDate: set.release_date,
      officialCount: set.card_count_official,
    },
    series: { id: set.series!.id, nameEn: set.series!.name_en },
    pokemon: data.card_pokemon
      .map((cp) => cp.pokemon)
      .filter((p): p is NonNullable<typeof p> => !!p)
      .map((p) => ({
        dexId: p.dex_id,
        nameEn: p.name_en,
        slug: p.slug,
        evolvesFromDex: p.evolves_from_dex,
      })),
  };
}

export type PokemonLink = { nameEn: string; slug: string };

/** The species a Pokémon evolves from and those it evolves into, as far as the catalog has them. */
export async function getEvolutions(
  dexId: number,
  fromDex: number | null,
): Promise<{ from: PokemonLink | null; into: PokemonLink[] }> {
  "use cache";
  cached();
  const { data, error } = await createPublicClient()
    .from("pokemon")
    .select("dex_id, name_en, slug, evolves_from_dex")
    .or(`evolves_from_dex.eq.${dexId}${fromDex === null ? "" : `,dex_id.eq.${fromDex}`}`)
    .order("dex_id");
  if (error) fail(`evolutions of ${dexId}`, error);
  const link = (p: (typeof data)[number]): PokemonLink => ({ nameEn: p.name_en, slug: p.slug });
  const from = data.find((p) => p.dex_id === fromDex);
  return {
    from: from ? link(from) : null,
    into: data.filter((p) => p.evolves_from_dex === dexId).map(link),
  };
}

/**
 * The homepage's hand: a random draw of 60 cards from the whole catalog, the same all week (the
 * week number seeds the draw), of which the `count` showiest finishes are shown.
 */
export async function getWeeklyHand(count = 5): Promise<CardSummary[]> {
  "use cache";
  // Daily revalidation flips the weekly hand on Monday without regenerating the homepage every hour.
  cached("days", "catalog-lists");
  const { data, error } = await createPublicClient()
    .rpc("weekly_cards", { seed: String(weekIndex(new Date())), max_cards: 60 })
    .select(CARD_SUMMARY_SELECT);
  if (error) fail("weekly cards", error);
  return pickShowpieces((data as unknown as CardSummaryRow[]).map(toSummary), count);
}

/** A small sample of card ids to prerender at build time; the rest render on first visit. */
export async function getFeaturedCardIds(limit = 24): Promise<string[]> {
  "use cache";
  cached("max", "catalog-lists");
  const cards = await getLatestCards(limit);
  return cards.map((c) => c.id);
}

/** Enough for every card of the three newest sets (the /new page); the API returns at most 1000. */
export const NEW_CARDS_LIMIT = 1000;

export async function getLatestCards(limit = 48): Promise<CardSummary[]> {
  "use cache";
  cached("max", "catalog-lists");
  const db = createPublicClient();
  const { data: sets, error } = await db
    .from("sets")
    .select("id")
    .gt("card_count_with_image", 0)
    .order("release_date", { ascending: false })
    .limit(3);
  if (error) fail("latest sets", error);
  const { data, error: cardsError } = await db
    .from("cards")
    .select(CARD_SUMMARY_SELECT)
    .in(
      "set_id",
      sets.map((s) => s.id),
    )
    .eq("has_image", true)
    .order("sort_number", { ascending: false })
    .limit(limit);
  if (cardsError) fail("latest cards", cardsError);
  return (data as CardSummaryRow[]).map(toSummary);
}

export type RelatedCards = { samePokemon: CardSummary[]; sameIllustrator: CardSummary[] };

/**
 * The newest cards with an image of any of these Pokémon. Read from each Pokémon's sorted list
 * (card_pokemon_sorted_idx: the cards' dates, copied onto their Pokémon links), which stops after
 * the top rows; going through the cards themselves meant every card for a Pokémon with few.
 */
async function newestOfPokemon(
  db: ReturnType<typeof createPublicClient>,
  dexIds: number[],
  exceptId: string,
  limit: number,
) {
  // A card with two of these Pokémon is listed twice: enough rows to have `limit` cards.
  const { data: links, error } = await db
    .from("card_pokemon")
    .select("card_id")
    .in("dex_id", dexIds)
    .eq("has_image", true)
    .neq("card_id", exceptId)
    .order("sort_at", { ascending: false, nullsFirst: false })
    .limit(limit * dexIds.length);
  if (error) return { data: null, error };
  const ids = [...new Set(links.map((l) => l.card_id))].slice(0, limit);
  if (!ids.length) return { data: [], error: null };
  const { data: cards, error: cardsError } = await db.from("cards").select(CARD_SUMMARY_SELECT).in("id", ids);
  if (cardsError) return { data: null, error: cardsError };
  const order = new Map(ids.map((id, i) => [id, i]));
  return { data: cards.sort((a, b) => order.get(a.id)! - order.get(b.id)!), error: null };
}

export async function getRelatedCards(card: CardDetail, limit = 24): Promise<RelatedCards> {
  "use cache";
  cached();
  const db = createPublicClient();
  const dexIds = card.pokemon.map((p) => p.dexId);

  // Both at once: a card page that isn't cached yet waits for these.
  const [samePokemon, sameIllustrator] = await Promise.all([
    dexIds.length ? newestOfPokemon(db, dexIds, card.id, limit) : { data: [], error: null },
    card.illustrator
      ? db
          .from("cards")
          .select(`${CARD_SUMMARY_SELECT}, illustrators!inner(slug)`)
          .eq("illustrators.slug", card.illustrator.slug)
          .eq("has_image", true)
          .neq("id", card.id)
          .limit(limit)
      : { data: [], error: null },
  ]);
  if (samePokemon.error) fail("related by Pokémon", samePokemon.error);
  if (sameIllustrator.error) fail("related by illustrator", sameIllustrator.error);

  return {
    samePokemon: (samePokemon.data as unknown as CardSummaryRow[]).map(toSummary),
    sameIllustrator: (sameIllustrator.data as unknown as CardSummaryRow[]).map(toSummary),
  };
}

// ---------- Search ----------

/** Cards without an image are never returned (see getSet). */
export async function searchCards(normalizedQuery: string): Promise<CardSummary[]> {
  "use cache";
  cached("days", "catalog-lists");
  const db = createPublicClient();
  const { data, error } = await db.rpc("search_cards", {
    q: normalizedQuery,
    with_images_only: true,
    max_results: 120,
  });
  if (error) fail("search", error);
  if (!data.length) return [];

  // The RPC returns cards in rank order; fetch their images and keep that order.
  const ids = data.map((c) => c.id);
  const { data: images, error: imagesError } = await db
    .from("card_images")
    .select("card_id, base_url")
    .in("card_id", ids);
  if (imagesError) fail("search images", imagesError);
  const imageByCard = new Map(images.map((i) => [i.card_id, i.base_url]));
  return data.map((c) => ({
    id: c.id,
    setId: c.set_id,
    localId: c.local_id,
    nameEn: c.name_en,
    imageBaseUrl: imageByCard.get(c.id) ?? null,
    effectProfile: c.effect_profile,
    stage: c.stage,
    rarityCode: c.rarity_code,
    category: c.category,
  }));
}

// ---------- Illustrators & Pokémon ----------

export type IllustratorSummary = { name: string; slug: string; cardCount: number; imageCount: number };

export async function getIllustrators(): Promise<IllustratorSummary[]> {
  "use cache";
  cached("max", "catalog-lists");
  const db = createPublicClient();
  const { data, error } = await retryOnTimeout(() =>
    db
      .from("illustrator_stats")
      .select("name, slug, card_count, image_count")
      .order("image_count", { ascending: false })
      .order("card_count", { ascending: false }),
  );
  if (error) fail("illustrators", error);
  return data.map((i) => ({
    name: i.name!,
    slug: i.slug!,
    cardCount: i.card_count ?? 0,
    imageCount: i.image_count ?? 0,
  }));
}

/** Finishes worth showing off on the illustrators page, looked for first. */
const SHOWY_FINISHES = ["illustration-rare", "rainbow", "gold", "full-art-texture", "holo-full"] as const;

/**
 * A few of an illustrator's showiest cards for the illustrators page: their striking finishes
 * first, else their latest cards. One small query each (cached per illustrator); a single query
 * for every illustrator at once would run past the API's row limit.
 */
export async function getIllustratorShowcase(slug: string, count: number): Promise<CardSummary[]> {
  "use cache";
  cached("max", `illustrator:${slug}`);
  if (!isSlug(slug)) return [];
  const db = createPublicClient();
  const base = () =>
    db
      .from("cards")
      .select(`${CARD_SUMMARY_SELECT}, illustrators!inner(slug)`)
      .eq("illustrators.slug", slug)
      .eq("has_image", true)
      .order("source_updated_at", { ascending: false, nullsFirst: false });
  const { data: showy, error } = await base()
    .in("effect_profile", [...SHOWY_FINISHES])
    .limit(24);
  if (error) fail(`showcase ${slug}`, error);
  let cards = (showy as unknown as CardSummaryRow[]).map(toSummary);
  if (cards.length < count) {
    const { data: latest, error: latestError } = await base().limit(count * 2);
    if (latestError) fail(`showcase ${slug}`, latestError);
    const more = (latest as unknown as CardSummaryRow[])
      .map(toSummary)
      .filter((c) => !cards.some((s) => s.id === c.id));
    cards = [...cards, ...more];
  }
  return pickShowpieces(cards, count);
}

export async function getIllustrator(
  slug: string,
): Promise<{ name: string; slug: string; cards: CardSummary[] } | null> {
  "use cache";
  cached("max", `illustrator:${slug}`);
  if (!isSlug(slug)) return null;
  const db = createPublicClient();
  const { data: illustrator, error } = await db
    .from("illustrators")
    .select("id, name, slug")
    .eq("slug", slug)
    .maybeSingle();
  if (error) fail(`illustrator ${slug}`, error);
  if (!illustrator) return null;
  const { data: cards, error: cardsError } = await db
    .from("cards")
    .select(CARD_SUMMARY_SELECT)
    .eq("illustrator_id", illustrator.id)
    .order("has_image", { ascending: false })
    .order("source_updated_at", { ascending: false, nullsFirst: false });
  if (cardsError) fail(`cards by ${slug}`, cardsError);
  return {
    name: illustrator.name,
    slug: illustrator.slug,
    cards: (cards as CardSummaryRow[]).map(toSummary),
  };
}

/** An illustrator's written bio (if any) plus the facts for describeIllustrator(). */
export async function getIllustratorProfile(
  slug: string,
): Promise<{ bio: string | null; cards: IllustratorCardFacts[] } | null> {
  "use cache";
  cached("max", `illustrator:${slug}`);
  if (!isSlug(slug)) return null;
  const db = createPublicClient();
  const { data: illustrator, error } = await db
    .from("illustrators")
    .select("id, bio_en")
    .eq("slug", slug)
    .maybeSingle();
  if (error) fail(`illustrator profile ${slug}`, error);
  if (!illustrator) return null;

  type Row = {
    rarity_code: string | null;
    sets: { release_date: string | null; series: { name_en: string } | null };
    card_pokemon: { pokemon: { name_en: string } | null }[];
  };
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error: cardsError } = await db
      .from("cards")
      .select("rarity_code, sets!inner(release_date, series(name_en)), card_pokemon(pokemon(name_en))")
      .eq("illustrator_id", illustrator.id)
      .eq("has_image", true)
      .order("id")
      .range(from, from + 999);
    if (cardsError) fail(`illustrator facts ${slug}`, cardsError);
    rows.push(...(data as unknown as Row[]));
    if (data.length < 1000) break;
  }
  return {
    bio: illustrator.bio_en,
    cards: rows.map((r) => ({
      year: r.sets.release_date ? Number(r.sets.release_date.slice(0, 4)) : null,
      series: r.sets.series?.name_en ?? null,
      rarityCode: r.rarity_code,
      pokemon: r.card_pokemon.flatMap((cp) => (cp.pokemon ? [cp.pokemon.name_en] : [])),
    })),
  };
}

export async function getPokemon(slug: string): Promise<{
  dexId: number;
  nameEn: string;
  cards: CardSummary[];
} | null> {
  "use cache";
  cached("max", `pokemon:${slug}`);
  if (!isSlug(slug)) return null;
  const db = createPublicClient();
  const { data: pokemon, error } = await db
    .from("pokemon")
    .select("dex_id, name_en")
    .eq("slug", slug)
    .maybeSingle();
  if (error) fail(`pokemon ${slug}`, error);
  if (!pokemon) return null;
  const { data: cards, error: cardsError } = await db
    .from("cards")
    .select(`${CARD_SUMMARY_SELECT}, card_pokemon!inner(dex_id)`)
    .eq("card_pokemon.dex_id", pokemon.dex_id)
    .order("has_image", { ascending: false })
    .order("source_updated_at", { ascending: false, nullsFirst: false });
  if (cardsError) fail(`cards of ${slug}`, cardsError);
  return {
    dexId: pokemon.dex_id,
    nameEn: pokemon.name_en,
    cards: (cards as unknown as CardSummaryRow[]).map(toSummary),
  };
}

/** What a Pokémon's summary is built from (describePokemon): its cards with images. */
export async function getPokemonProfile(dexId: number): Promise<PokemonCardFacts[]> {
  "use cache";
  cached();
  const db = createPublicClient();
  type Row = {
    rarity_code: string | null;
    sets: { release_date: string | null };
    illustrators: { name: string } | null;
  };
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("cards")
      .select("rarity_code, sets!inner(release_date), illustrators(name), card_pokemon!inner(dex_id)")
      .eq("card_pokemon.dex_id", dexId)
      .eq("has_image", true)
      .order("id")
      .range(from, from + 999);
    if (error) fail(`pokemon facts ${dexId}`, error);
    rows.push(...(data as unknown as Row[]));
    if (data.length < 1000) break;
  }
  return rows.map((r) => ({
    year: r.sets.release_date ? Number(r.sets.release_date.slice(0, 4)) : null,
    rarityCode: r.rarity_code,
    illustrator: r.illustrators?.name ?? null,
  }));
}

// ---------- Sitemap ----------

/** A page and when its catalog data last changed (the import writes updated_at). */
export type SitemapEntry = { id: string; updatedAt: string };

/** Paths worth indexing: sets, cards with an image, illustrators and Pokémon with images. */
export async function getSitemapPaths(): Promise<{
  sets: SitemapEntry[];
  cards: SitemapEntry[];
  illustrators: string[];
  pokemon: string[];
}> {
  "use cache";
  cached("max", "catalog-lists");
  const db = createPublicClient();
  const cards: SitemapEntry[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("cards")
      .select("id, updated_at")
      .eq("has_image", true)
      .order("id")
      .range(from, from + 999);
    if (error) fail("sitemap cards", error);
    cards.push(...data.map((c) => ({ id: c.id, updatedAt: c.updated_at })));
    if (data.length < 1000) break;
  }
  const [sets, illustrators, pokemon] = await Promise.all([
    db.from("sets").select("id, updated_at"),
    retryOnTimeout(() => db.from("illustrator_stats").select("slug").gt("image_count", 0).limit(5000)),
    db
      .from("pokemon")
      .select("slug, card_pokemon!inner(cards!inner(has_image))")
      .eq("card_pokemon.cards.has_image", true)
      .limit(5000),
  ]);
  if (sets.error) fail("sitemap sets", sets.error);
  if (illustrators.error) fail("sitemap illustrators", illustrators.error);
  if (pokemon.error) fail("sitemap pokemon", pokemon.error);
  return {
    sets: sets.data.map((s) => ({ id: s.id, updatedAt: s.updated_at })),
    cards,
    illustrators: illustrators.data.map((i) => i.slug!).filter(Boolean),
    pokemon: [...new Set(pokemon.data.map((p) => p.slug))],
  };
}
