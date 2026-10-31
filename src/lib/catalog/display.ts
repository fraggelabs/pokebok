import type { CardSummary } from "./queries";

/** English name when known; otherwise the original Japanese name (never a guess). */
export function cardDisplayName(card: Pick<CardSummary, "nameEn" | "nameJa">): string {
  return card.nameEn ?? card.nameJa;
}

export function isUntranslated(card: Pick<CardSummary, "nameEn">): boolean {
  return card.nameEn === null;
}

/** "1 card", "12 cards". */
export function cardCount(n: number, adjective = ""): string {
  return `${n} ${adjective ? `${adjective} ` : ""}${n === 1 ? "card" : "cards"}`;
}

/** Card number as printed: "201" in set "SV2a" → "SV2a 201". */
export function cardNumber(card: Pick<CardSummary, "setId" | "localId">): string {
  return `${card.setId} ${card.localId}`;
}

export function formatReleaseDate(date: string | null, style: "long" | "year" = "long"): string | null {
  if (!date) return null;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return style === "year"
    ? String(parsed.getUTCFullYear())
    : parsed.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}
