import { TCGDEX_IMAGE_ORIGIN } from "./images";

/**
 * Serves TCGdex's card images and set logos from our domain (src/app/card-img/[...path]/route.ts).
 * Only a real image is handed to Vercel's CDN to keep: TCGdex's single server answers 503 when
 * asked for many images at once, and an error kept by the CDN would show as a broken image for
 * as long as the image would have been kept. Errors are marked no-store, so the next request
 * asks TCGdex again.
 */

/** Paths TCGdex serves images under: language, series, set, card and file (or a set's logo). */
const IMAGE_PATH = /^[a-z]{2}(?:\/[A-Za-z0-9][A-Za-z0-9._-]*){1,4}\.(?:webp|png|jpg)$/;

export function isImagePath(segments: string[]): boolean {
  const path = segments.join("/");
  return !segments.some((s) => s === "." || s === ".." || s.includes("..")) && IMAGE_PATH.test(path);
}

/** Browsers keep an image a year (it never changes under its URL); the CDN keeps it 30 days. */
const IMAGE_HEADERS = {
  "Cache-Control": "public, max-age=31536000, immutable",
  "Vercel-CDN-Cache-Control": "public, max-age=2592000",
};
const NO_STORE = { "Cache-Control": "no-store" };

/** Pauses before each new try; TCGdex's limit is short, so a few hundred ms usually does. */
const RETRY_DELAYS = [300, 900];

function worthRetrying(status: number): boolean {
  return status === 429 || status >= 500;
}

export async function fetchTcgdexImage(
  segments: string[],
  fetchImpl: typeof fetch = fetch,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<Response> {
  if (!isImagePath(segments)) return new Response("Not found", { status: 404, headers: NO_STORE });
  const url = `${TCGDEX_IMAGE_ORIGIN}/${segments.join("/")}`;

  let lastStatus = 502;
  for (let attempt = 0; attempt <= RETRY_DELAYS.length; attempt++) {
    if (attempt > 0) await sleep(RETRY_DELAYS[attempt - 1]);
    let upstream: Response;
    try {
      upstream = await fetchImpl(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    } catch {
      lastStatus = 502;
      continue;
    }
    const type = upstream.headers.get("content-type") ?? "";
    if (upstream.ok && type.startsWith("image/")) {
      return new Response(upstream.body, {
        status: 200,
        headers: { "Content-Type": type, ...IMAGE_HEADERS },
      });
    }
    await upstream.body?.cancel();
    lastStatus = upstream.ok ? 502 : upstream.status;
    if (!worthRetrying(lastStatus)) break;
  }
  // 404 stays 404 (TCGdex has no such image); anything else is a passing failure.
  const status = lastStatus === 404 ? 404 : 503;
  return new Response(status === 404 ? "Not found" : "Image temporarily unavailable", {
    status,
    headers: NO_STORE,
  });
}
