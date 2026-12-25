import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { CardSummary } from "@/lib/catalog/queries";
import { retryOnTimeout } from "@/lib/catalog/retry";
import { pickShowpieces } from "@/lib/catalog/effects";
import { createPublicClient } from "@/lib/supabase/public";
import { pickForWeek } from "./rotation";

/**
 * Public discovery data: homepage sections, themes, tags and featured illustrators.
 * Static theme/tag pages use "max" (30 days revalidate) and rely on admin actions to call
 * updateTag("discovery") immediately on edits. Weekly/date-based rotations use "days" (24h)
 * so they flip on schedule without hourly ISR regeneration.
 */

const CARD_SELECT =
  "id, set_id, local_id, name_en, effect_profile, stage, rarity_code, category, card_images!inner(base_url)";

type CardRow = {
  id: string;
  set_id: string;
  local_id: string;
  name_en: string;
  effect_profile: CardSummary["effectProfile"];
  stage: string | null;
  rarity_code: string | null;
  category: string;
  card_images: { base_url: string }[];
};

function toSummary(c: CardRow): CardSummary {
  return {
    id: c.id,
    setId: c.set_id,
    localId: c.local_id,
    nameEn: c.name_en,
    imageBaseUrl: c.card_images[0]?.base_url ?? null,
    effectProfile: c.effect_profile,
    stage: c.stage,
    rarityCode: c.rarity_code,
    category: c.category,
  };
}

function cached(profile: "days" | "max" = "max", ...extraTags: string[]) {
  if (profile === "days") cacheLife("days");
  else cacheLife("max");
  cacheTag("discovery", ...extraTags);
}

/** A theme needs this many tagged cards with images before it is featured. */
export const MIN_THEME_CARDS = 5;

export type HomepageSection = { id: number; kind: string; config: Record<string, unknown> };

export async function getHomepageSections(): Promise<HomepageSection[]> {
  "use cache";
  cached();
  const { data, error } = await createPublicClient()
    .from("homepage_sections")
    .select("id, kind, config")
    .eq("active", true)
    .order("position");
  if (error) throw new Error(`homepage sections: ${error.message}`);
  return data.map((s) => ({ id: s.id, kind: s.kind, config: (s.config ?? {}) as Record<string, unknown> }));
}

/** Approved, image-bearing cards that carry any of the given tags (newest first). */
async function cardsWithTags(tagSlugs: string[], limit: number, skip = 0): Promise<CardSummary[]> {
  if (tagSlugs.length === 0) return [];
  // A database function: the equivalent join through PostgREST times out with many tags.
  const { data, error } = await createPublicClient()
    .rpc("tagged_cards", { tag_slugs: tagSlugs, max_cards: limit, skip })
    .select(`${CARD_SELECT}, source_updated_at`)
    .order("source_updated_at", { ascending: false, nullsFirst: false })
    .order("id");
  if (error) throw new Error(`tagged cards: ${error.message}`);
  return (data as unknown as CardRow[]).map(toSummary);
}

async function countTagged(tagSlugs: string[]): Promise<number> {
  if (tagSlugs.length === 0) return 0;
  const { data, error } = await createPublicClient().rpc("tagged_card_count", { tag_slugs: tagSlugs });
  if (error) throw new Error(`tagged card count: ${error.message}`);
  return data;
}

/** Theme and tag pages show this many cards a page (fills rows of 2, 3, 4 and 6). */
export const CARDS_PER_PAGE = 48;

export type CardPage = { cards: CardSummary[]; page: number; pageCount: number; total: number };

/** One page of the cards with any of the tags; null when the page does not exist. */
async function taggedPage(tagSlugs: string[], page: number): Promise<CardPage | null> {
  const total = await countTagged(tagSlugs);
  const pageCount = Math.max(1, Math.ceil(total / CARDS_PER_PAGE));
  if (!Number.isInteger(page) || page < 1 || page > pageCount) return null;
  const cards = await cardsWithTags(tagSlugs, CARDS_PER_PAGE, (page - 1) * CARDS_PER_PAGE);
  return { cards, page, pageCount, total };
}

export type Theme = { slug: string; title: string; description: string | null; tagSlugs: string[] };
/** A theme with its newest cards (a preview for lists and the homepage) and the full count. */
export type ThemeWithCards = Theme & { cards: CardSummary[]; cardCount: number };

const THEME_PREVIEW_CARDS = 20;

export async function getThemes(): Promise<ThemeWithCards[]> {
  "use cache";
  cached();
  const { data, error } = await createPublicClient()
    .from("themes")
    .select("slug, title, description, tag_slugs")
    .eq("active", true)
    .order("sort_order");
  if (error) throw new Error(`themes: ${error.message}`);
  // One theme at a time: each count scans the tagged cards (~0.2 s), and running all of them at
  // once starved other queries past the database's statement timeout during builds.
  const themes: ThemeWithCards[] = [];
  for (const t of data) {
    const cards = await cardsWithTags(t.tag_slugs, THEME_PREVIEW_CARDS);
    const cardCount = await countTagged(t.tag_slugs);
    themes.push({
      slug: t.slug,
      title: t.title,
      description: t.description,
      tagSlugs: t.tag_slugs,
      cards,
      cardCount,
    });
  }
  return themes;
}

export async function getThemePage(slug: string, page: number): Promise<(Theme & CardPage) | null> {
  "use cache";
  cached();
  const theme = (await getThemes()).find((t) => t.slug === slug);
  if (!theme) return null;
  const cards = await taggedPage(theme.tagSlugs, page);
  if (!cards) return null;
  const { slug: s, title, description, tagSlugs } = theme;
  return { slug: s, title, description, tagSlugs, ...cards };
}

/**
 * A wider pick of a theme's cards (its newest 300) for showcases that choose the most striking
 * finishes (pickShowpieces); the theme's own preview is only its newest 20.
 */
export async function getThemeShowcase(tagSlugs: string[]): Promise<CardSummary[]> {
  "use cache";
  cached();
  return pickShowpieces(await cardsWithTags(tagSlugs, 300), 5);
}

/** Every theme's showcase cards by slug (for the Themes page), fetched one theme at a time. */
export async function getThemeShowcases(themes: Theme[]): Promise<Map<string, CardSummary[]>> {
  const showcases = new Map<string, CardSummary[]>();
  for (const theme of themes) showcases.set(theme.slug, await getThemeShowcase(theme.tagSlugs));
  return showcases;
}

/** This week's theme among themes with enough cards; rotates every Monday. */
export async function getWeeklyTheme(): Promise<ThemeWithCards | null> {
  "use cache";
  cached("days");
  const eligible = (await getThemes()).filter((t) => t.cardCount >= MIN_THEME_CARDS);
  return pickForWeek(eligible, new Date());
}

export type TagSummary = { slug: string; nameEn: string; description: string | null; count: number };

export async function getTags(): Promise<TagSummary[]> {
  "use cache";
  cached();
  const db = createPublicClient();
  const [{ data: tags, error }, { data: links, error: linkError }] = await Promise.all([
    db.from("tags").select("id, slug, name_en, description").order("name_en"),
    db.rpc("tag_counts"),
  ]);
  if (error) throw new Error(`tags: ${error.message}`);
  if (linkError) throw new Error(`card tags: ${linkError.message}`);
  const counts = new Map<number, number>(links.map((l) => [l.tag_id, l.count]));
  return tags.map((t) => ({
    slug: t.slug,
    nameEn: t.name_en,
    description: t.description,
    count: counts.get(t.id) ?? 0,
  }));
}

export async function getTagPage(slug: string, page: number): Promise<(TagSummary & CardPage) | null> {
  "use cache";
  cached();
  const tag = (await getTags()).find((t) => t.slug === slug);
  if (!tag) return null;
  const cards = await taggedPage([slug], page);
  return cards && { ...tag, ...cards };
}

export async function getCardTags(cardId: string): Promise<{ slug: string; nameEn: string }[]> {
  "use cache";
  // "max", unlike weekly rotations: tag reviews revalidate "discovery" right away.
  cached("max", `card:${cardId}`);
  const { data, error } = await createPublicClient()
    .from("card_tags")
    .select("tags!inner(slug, name_en)")
    .eq("card_id", cardId)
    .eq("status", "approved");
  if (error) throw new Error(`card tags: ${error.message}`);
  return (data as unknown as { tags: { slug: string; name_en: string } }[])
    .map((r) => ({ slug: r.tags.slug, nameEn: r.tags.name_en }))
    .sort((a, b) => a.nameEn.localeCompare(b.nameEn));
}

export type FeaturedIllustrator = {
  name: string;
  slug: string;
  bio: string | null;
  cardCount: number;
  firstYear: number | null;
  lastYear: number | null;
  cards: CardSummary[];
};

/** Rotates weekly among illustrators with at least `minCards` cards that have images. */
export async function getFeaturedIllustrator(minCards = 8): Promise<FeaturedIllustrator | null> {
  "use cache";
  cached("days");
  const db = createPublicClient();
  const { data: candidates, error } = await retryOnTimeout(() =>
    db
      .from("illustrator_stats")
      .select("id, name, slug, image_count")
      .gte("image_count", minCards)
      .order("slug"),
  );
  if (error) throw new Error(`illustrators: ${error.message}`);
  const pick = pickForWeek(candidates, new Date(), 3);
  if (!pick) return null;

  const [{ data: illustrator }, { data: cards, error: cardsError }] = await Promise.all([
    db.from("illustrators").select("bio_en").eq("id", pick.id!).maybeSingle(),
    db
      .from("cards")
      .select(`${CARD_SELECT}, sets!inner(release_date)`)
      .eq("illustrator_id", pick.id!)
      .eq("has_image", true)
      .order("source_updated_at", { ascending: false, nullsFirst: false }),
  ]);
  if (cardsError) throw new Error(`illustrator cards: ${cardsError.message}`);
  const rows = cards as unknown as (CardRow & { sets: { release_date: string | null } })[];
  const years = rows
    .map((c) => c.sets.release_date?.slice(0, 4))
    .filter(Boolean)
    .map(Number);
  return {
    name: pick.name!,
    slug: pick.slug!,
    bio: illustrator?.bio_en ?? null,
    cardCount: rows.length,
    firstYear: years.length ? Math.min(...years) : null,
    lastYear: years.length ? Math.max(...years) : null,
    cards: rows.slice(0, 20).map(toSummary),
  };
}

export type UpcomingRelease = { id: number; nameEn: string; releaseDate: string };

/**
 * Announced sets (entered in the admin) that are not out yet, soonest first. A release drops off
 * on its release day; the daily cache lifetime handles that without hourly rebuilds.
 */
export async function getUpcomingReleases(): Promise<UpcomingRelease[]> {
  "use cache";
  cached("days");
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await createPublicClient()
    .from("upcoming_releases")
    .select("id, name_en, release_date")
    .gt("release_date", today)
    .order("release_date")
    .limit(4);
  if (error) throw new Error(`upcoming releases: ${error.message}`);
  return data.map((r) => ({ id: r.id, nameEn: r.name_en, releaseDate: r.release_date }));
}
