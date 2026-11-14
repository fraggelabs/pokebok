/** Card image URLs (TCGdex). A null base URL means "no image yet". */

export const CARD_IMAGE_WIDTH = 600;
export const CARD_IMAGE_HEIGHT = 825;

export type CardImageSize = "low" | "high";

/** TCGdex serves low (245×337) and high (600×825) renditions as webp and png. */
export function cardImageUrl(baseUrl: string, size: CardImageSize, format: "webp" | "png" = "webp"): string {
  return `${baseUrl}/${size}.${format}`;
}

export function cardImageSrcSet(baseUrl: string): string {
  return `${cardImageUrl(baseUrl, "low")} 245w, ${cardImageUrl(baseUrl, "high")} 600w`;
}

/**
 * Card images and set logos are shown through our own domain: /card-images/ is rewritten to
 * TCGdex's image server and Vercel's CDN keeps a copy (next.config.ts). TCGdex's single server
 * answers 503 when one visitor asks for many images at once; this way it is asked once per image
 * and region, and visitors' browsers never talk to it. Data, links and SEO keep TCGdex's own URL.
 */
export const TCGDEX_IMAGE_ORIGIN = "https://assets.tcgdex.net";
export const CARD_IMAGE_PATH = "/card-images";

export function viaOurDomain(url: string): string {
  return url.startsWith(`${TCGDEX_IMAGE_ORIGIN}/`)
    ? CARD_IMAGE_PATH + url.slice(TCGDEX_IMAGE_ORIGIN.length)
    : url;
}
