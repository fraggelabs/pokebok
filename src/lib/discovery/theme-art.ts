/**
 * Themes with background art in public/brand/themes/<slug>.webp, made for PokeBok. A theme
 * without one (say, a new theme added by an admin) gets a soft colour wash instead. Images are
 * about 3:1 (1536 x 512), main motif to the right; the left side sits under the text, faded out.
 */
const THEME_BACKGROUNDS = new Set([
  "autumn-leaves",
  "better-together",
  "big-skies",
  "city-lights",
  "cozy-pokemon",
  "golden-hour",
  "in-bloom",
  "into-the-woods",
  "mountain-air",
  "ocean-life",
  "rainy-days",
  "snack-time",
  "under-the-stars",
  "winter-wonderland",
]);

/** The theme's background image path, or null when it has none. */
export function themeBackground(slug: string): string | null {
  return THEME_BACKGROUNDS.has(slug) ? `/brand/themes/${slug}.webp` : null;
}
