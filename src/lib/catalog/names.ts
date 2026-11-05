/** Name helpers for the catalog: Pokédex lookups, URL slugs and card number ordering. */

export type Species = { dexId: number; nameEn: string; evolvesFromDex?: number | null };

/**
 * Finds the species named in a card name when the source has no Pokédex number. Names match
 * whole words only ("Mew" is not found inside "Mewtwo"); longer names win where matches
 * overlap ("Mime Jr." over "Mime"). Results are in reading order.
 */
export function findSpeciesInName(name: string, allSpecies: Species[]): Species[] {
  const text = name.toLowerCase();
  const byLength = [...allSpecies].sort((a, b) => b.nameEn.length - a.nameEn.length);
  const taken: { start: number; end: number; species: Species }[] = [];
  for (const species of byLength) {
    const escaped = species.nameEn.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    for (const match of text.matchAll(new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "g"))) {
      const start = match.index;
      const end = start + match[0].length;
      if (taken.some((t) => start < t.end && end > t.start)) continue;
      taken.push({ start, end, species });
    }
  }
  return taken.sort((a, b) => a.start - b.start).map((t) => t.species);
}

export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/♀/g, "-f")
    .replace(/♂/g, "-m")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Numeric part of a card number for natural ordering ("006" → 6, "TG05" → 5). */
export function sortNumber(localId: string): number | null {
  const match = localId.match(/\d+/);
  return match ? Number(match[0]) : null;
}
