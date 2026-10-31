import type { MetadataRoute } from "next";
import { getSitemapPaths } from "@/lib/catalog/queries";
import { getTags, getThemes } from "@/lib/discovery/queries";
import { siteUrl } from "@/lib/supabase/env";

/** Public catalog pages for search engines. Personal pages (collection, account) are left out. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const [paths, themes, tags] = await Promise.all([getSitemapPaths(), getThemes(), getTags()]);
  const url = (path: string) => `${base}${path}`;
  const enc = encodeURIComponent;
  return [
    ...["/", "/sets", "/explore", "/illustrators", "/themes"].map((p) => ({ url: url(p) })),
    ...paths.sets.map((id) => ({ url: url(`/sets/${enc(id)}`) })),
    ...themes.map((t) => ({ url: url(`/themes/${t.slug}`) })),
    ...tags.filter((t) => t.count > 0).map((t) => ({ url: url(`/tags/${t.slug}`) })),
    ...paths.illustrators.map((slug) => ({ url: url(`/illustrators/${enc(slug)}`) })),
    ...paths.pokemon.map((slug) => ({ url: url(`/pokemon/${slug}`) })),
    ...paths.cards.map((id) => ({ url: url(`/cards/${enc(id)}`) })),
  ];
}
