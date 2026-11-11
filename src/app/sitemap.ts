import type { MetadataRoute } from "next";
import { getSitemapPaths } from "@/lib/catalog/queries";
import { getTags, getThemes } from "@/lib/discovery/queries";
import { siteUrl } from "@/lib/supabase/env";

/**
 * Public catalog pages for search engines. Personal pages (collection, account) are left out.
 * Sets and cards carry the time their data was last imported, so search engines can fetch new and
 * changed pages first; other pages have no reliable date, so they get none rather than a guess.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const [paths, themes, tags] = await Promise.all([getSitemapPaths(), getThemes(), getTags()]);
  const url = (path: string) => `${base}${path}`;
  const enc = encodeURIComponent;
  return [
    ...["/", "/new", "/sets", "/illustrators", "/themes", "/about"].map((p) => ({ url: url(p) })),
    ...paths.sets.map((s) => ({ url: url(`/sets/${enc(s.id)}`), lastModified: s.updatedAt })),
    ...themes.map((t) => ({ url: url(`/themes/${t.slug}`) })),
    ...tags.filter((t) => t.count > 0).map((t) => ({ url: url(`/tags/${t.slug}`) })),
    ...paths.illustrators.map((slug) => ({ url: url(`/illustrators/${enc(slug)}`) })),
    ...paths.pokemon.map((slug) => ({ url: url(`/pokemon/${slug}`) })),
    ...paths.cards.map((c) => ({ url: url(`/cards/${enc(c.id)}`), lastModified: c.updatedAt })),
  ];
}
