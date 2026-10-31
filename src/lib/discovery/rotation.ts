/** Weekly rotation for homepage features (pure, unit-tested). Weeks start on Monday (ISO 8601). */

/** ISO week-numbering year and week, e.g. 2026-W44. */
export function isoWeek(date: Date): { year: number; week: number } {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7; // Monday = 1 … Sunday = 7
  d.setUTCDate(d.getUTCDate() + 4 - day); // Thursday of this week decides the year
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  return { year: d.getUTCFullYear(), week: Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7) };
}

/** A number that increases by one every week, so rotations never repeat at year boundaries. */
export function weekIndex(date: Date): number {
  // 1970-01-05 was a Monday.
  return Math.floor((date.getTime() - Date.UTC(1970, 0, 5)) / (7 * 86_400_000));
}

/** Picks this week's item from a stable list; a different list order changes the schedule. */
export function pickForWeek<T>(items: T[], date: Date, offset = 0): T | null {
  if (items.length === 0) return null;
  const n = items.length;
  return items[(((weekIndex(date) + offset) % n) + n) % n];
}
