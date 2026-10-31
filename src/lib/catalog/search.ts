/**
 * Normalizes text for search, applied both to the stored `search_text` (import) and to
 * user queries (app), so matching ignores case, Latin accents ("Pokemon" = "Pokémon"),
 * full/half-width forms and hiragana vs katakana ("りざーどん" = "リザードン").
 */
export function normalizeSearchText(text: string): string {
  return (
    text
      .normalize("NFKD")
      // Strip Latin combining accents only; Japanese voicing marks (U+3099/309A) are kept.
      .replace(/[̀-ͯ]/g, "")
      .normalize("NFKC")
      .toLowerCase()
      // Katakana → hiragana (ァ..ヶ → ぁ..ゖ).
      .replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
      .replace(/\s+/g, " ")
      .trim()
  );
}

export const MAX_QUERY_LENGTH = 100;

/** Cleans a raw query from the URL; returns null when there is nothing to search for. */
export function prepareQuery(raw: string | string[] | undefined): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;
  const normalized = normalizeSearchText(value).slice(0, MAX_QUERY_LENGTH);
  return normalized.length > 0 ? normalized : null;
}
