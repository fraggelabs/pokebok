/** Card image URLs. Only Japanese images are stored; a null base URL means "no image yet". */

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
