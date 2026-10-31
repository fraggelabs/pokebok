import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { CardSummary } from "@/lib/catalog/queries";
import { createPublicClient } from "@/lib/supabase/public";
import { pickForWeek } from "./rotation";

/**
 * Public discovery data: homepage sections, themes, tags and featured illustrators.
 * Cached for an hour (tag "discovery") so weekly rotations switch promptly and admin edits
 * show up quickly; admin actions revalidate the tag immediately.
 */

const CARD_SELECT =
  "id, set_id, local_id, name_en, name_ja, name_source, effect_profile, card_images!inner(base_url)";

type CardRow = {
  id: string;
  set_id: string;
  local_id: string;
  name_en: string | null;
  name_ja: string;
  name_source: CardSummary["nameSource"];
  effect_profile: CardSummary["effectProfile"];
  card_images: { base_url: string }[];
};

function toSummary(c: CardRow): CardSummary {
  return {
    id: c.id,
    setId: c.set_id,
    localId: c.local_id,
    nameEn: c.name_en,
    nameJa: c.name_ja,
    nameSource: c.name_source,
    imageBaseUrl: c.card_images[0]?.base_url ?? null,
    effectProfile: c.effect_profile,
  };
}

function cached() {
  cacheLife("hours");
  cacheTag("discovery");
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
async function cardsWithTags(tagSlugs: string[], limit: number): Promise<CardSummary[]> {
  if (tagSlugs.length === 0) return [];
  const { data, error } = await createPublicClient()
    .from("cards")
    .select(`${CARD_SELECT}, card_tags!inner(status, tags!inner(slug))`)
    .eq("card_tags.status", "approved")
    .in("card_tags.tags.slug", tagSlugs)
    .eq("has_image", true)
    .order("source_updated_at", { ascending: false, nullsFirst: false })
    .limit(limit);
  if (error) throw new Error(`tagged cards: ${error.message}`);
  // A card with two matching tags appears once per tag in the join; keep the first.
  const seen = new Set<string>();
  return (data as unknown as CardRow[]).filter((c) => !seen.has(c.id) && seen.add(c.id)).map(toSummary);
}

export type Theme = { slug: string; title: string; description: string | null; tagSlugs: string[] };
export type ThemeWithCards = Theme & { cards: CardSummary[] };

export async function getThemes(): Promise<ThemeWithCards[]> {
  "use cache";
  cached();
  const { data, error } = await createPublicClient()
    .from("themes")
    .select("slug, title, description, tag_slugs")
    .eq("active", true)
    .order("sort_order");
  if (error) throw new Error(`themes: ${error.message}`);
  return Promise.all(
    data.map(async (t) => ({
      slug: t.slug,
      title: t.title,
      description: t.description,
      tagSlugs: t.tag_slugs,
      cards: await cardsWithTags(t.tag_slugs, 200),
    })),
  );
}

export async function getTheme(slug: string): Promise<ThemeWithCards | null> {
  "use cache";
  cached();
  return (await getThemes()).find((t) => t.slug === slug) ?? null;
}

/** This week's theme among themes with enough cards; rotates every Monday. */
export async function getWeeklyTheme(): Promise<ThemeWithCards | null> {
  "use cache";
  cached();
  const eligible = (await getThemes()).filter((t) => t.cards.length >= MIN_THEME_CARDS);
  return pickForWeek(eligible, new Date());
}

export type TagSummary = { slug: string; nameEn: string; description: string | null; count: number };

export async function getTags(): Promise<TagSummary[]> {
  "use cache";
  cached();
  const db = createPublicClient();
  const [{ data: tags, error }, { data: links, error: linkError }] = await Promise.all([
    db.from("tags").select("id, slug, name_en, description").order("name_en"),
    db.from("card_tags").select("tag_id").eq("status", "approved"),
  ]);
  if (error) throw new Error(`tags: ${error.message}`);
  if (linkError) throw new Error(`card tags: ${linkError.message}`);
  const counts = new Map<number, number>();
  for (const l of links) counts.set(l.tag_id, (counts.get(l.tag_id) ?? 0) + 1);
  return tags.map((t) => ({
    slug: t.slug,
    nameEn: t.name_en,
    description: t.description,
    count: counts.get(t.id) ?? 0,
  }));
}

export async function getTag(slug: string): Promise<(TagSummary & { cards: CardSummary[] }) | null> {
  "use cache";
  cached();
  const tag = (await getTags()).find((t) => t.slug === slug);
  if (!tag) return null;
  return { ...tag, cards: await cardsWithTags([slug], 500) };
}

export async function getCardTags(cardId: string): Promise<{ slug: string; nameEn: string }[]> {
  "use cache";
  cached();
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
  cached();
  const db = createPublicClient();
  const { data: candidates, error } = await db
    .from("illustrator_stats")
    .select("id, name, slug, image_count")
    .gte("image_count", minCards)
    .order("slug");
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
    cards: rows.slice(0, 12).map(toSummary),
  };
}
