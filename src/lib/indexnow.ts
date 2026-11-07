import type { SupabaseClient } from "@supabase/supabase-js";
import { siteUrl } from "@/lib/supabase/env";

/**
 * IndexNow: tells Bing (and Yandex, Naver, Seznam…) right away which pages are new or changed,
 * instead of waiting for them to crawl. Google doesn't take part; it reads the sitemap's dates.
 *
 * The key is public by design: search engines fetch it from /<key>.txt (public/) to check that
 * a submission for www.pokebok.com comes from the site itself.
 */
export const INDEXNOW_KEY = "494ade2d5ee6c991b99b87c3789007c0";
const ENDPOINT = "https://api.indexnow.org/indexnow";
/** The protocol takes at most 10,000 URLs per request. */
const MAX_URLS = 10_000;

export type IndexNowResult = { submitted: number; skipped?: string; failed?: string };

/**
 * Submits URLs on this site. Only production submits: staging and previews would announce
 * pages search engines can't see. Never throws, so a failure can't fail the sync that calls it.
 */
export async function submitToIndexNow(
  urls: string[],
  options: { fetch?: typeof fetch; environment?: string; base?: string } = {},
): Promise<IndexNowResult> {
  const environment = options.environment ?? process.env.VERCEL_ENV;
  if (environment !== "production") return { submitted: 0, skipped: "not production" };
  if (urls.length === 0) return { submitted: 0 };
  const base = options.base ?? siteUrl();
  const host = new URL(base).host;
  const send = options.fetch ?? fetch;
  let submitted = 0;
  try {
    for (let i = 0; i < urls.length; i += MAX_URLS) {
      const urlList = urls.slice(i, i + MAX_URLS);
      const response = await send(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          host,
          key: INDEXNOW_KEY,
          keyLocation: `${base}/${INDEXNOW_KEY}.txt`,
          urlList,
        }),
      });
      // 200 and 202 both mean received; anything else is reported, not retried.
      if (response.status !== 200 && response.status !== 202) {
        return { submitted, failed: `HTTP ${response.status}` };
      }
      submitted += urlList.length;
    }
    return { submitted };
  } catch (error) {
    return { submitted, failed: String(error) };
  }
}

/** The pages an import changed: each imported set's page and its cards with an image. */
export async function importedPageUrls(
  db: SupabaseClient,
  setIds: string[],
  base = siteUrl(),
): Promise<string[]> {
  if (setIds.length === 0) return [];
  const urls = setIds.map((id) => `${base}/sets/${encodeURIComponent(id)}`);
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("cards")
      .select("id")
      .in("set_id", setIds)
      .eq("has_image", true)
      .order("id")
      .range(from, from + 999);
    if (error) throw new Error(`indexnow cards: ${error.message}`);
    urls.push(...data.map((c: { id: string }) => `${base}/cards/${encodeURIComponent(c.id)}`));
    if (data.length < 1000) break;
  }
  return urls;
}

/** Announces an import's pages after the cache refresh; reports problems instead of throwing. */
export async function announceImport(db: SupabaseClient, setIds: string[]): Promise<IndexNowResult> {
  if (process.env.VERCEL_ENV !== "production") return { submitted: 0, skipped: "not production" };
  try {
    return await submitToIndexNow(await importedPageUrls(db, setIds));
  } catch (error) {
    return { submitted: 0, failed: String(error) };
  }
}
