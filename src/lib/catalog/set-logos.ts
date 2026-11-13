import { GALLERY_PARENT_SETS } from "./gallery";

/**
 * Logos for sets where TCGdex's own logo field gives nothing we can show. A logo from TCGdex's
 * data always wins, so these stop mattering if it adds one.
 */

const TCGDEX_LOGOS = "https://assets.tcgdex.net/en";

/** TCGdex lists these logos, but serves them only as PNG, not the WebP the site normally uses. */
const PNG_LOGOS: Readonly<Record<string, string>> = {
  basep: `${TCGDEX_LOGOS}/base/basep/logo.png`,
  hgss3: `${TCGDEX_LOGOS}/hgss/hgss3/logo.png`,
  xy3: `${TCGDEX_LOGOS}/xy/xy3/logo.png`,
};

/** Subsets printed in a main set. They carry its logo on their packs, so they borrow it from TCGdex. */
const PARENT_LOGOS: Readonly<Record<string, string>> = {
  ...Object.fromEntries(
    Object.entries(GALLERY_PARENT_SETS).map(([id, parent]) => [
      id,
      `${TCGDEX_LOGOS}/swsh/${parent}/logo.webp`,
    ]),
  ),
  sma: `${TCGDEX_LOGOS}/sm/sm115/logo.webp`,
};

/**
 * No English logo at TCGdex. Copies in public/brand/sets: from the Pokémon TCG API (decision 025),
 * and Delta Reign from the owner while TCGdex has none (the nightly sync stores TCGdex's once it
 * comes, and that wins).
 */
const LOCAL_LOGOS: Readonly<Record<string, string>> = {
  sv05: "/brand/sets/sv05.webp",
  svp: "/brand/sets/svp.webp",
  me06: "/brand/sets/me06.webp",
};

const OWN_LOGOS = new Map(Object.entries({ ...PNG_LOGOS, ...PARENT_LOGOS, ...LOCAL_LOGOS }));

/** The image to show as a set's logo, or null if it has none. */
export function setLogoSrc(set: { id: string; logoUrl: string | null }): string | null {
  if (set.logoUrl) return `${set.logoUrl}.webp`;
  return OWN_LOGOS.get(set.id) ?? null;
}

/**
 * Sets whose logo doesn't tell them apart from other sets: the promo star, the POP series' badge,
 * and subsets with their main set's logo. The set's name is shown with it.
 */
const SHARED_LOGO = /^(basep|np|dpp|hgssp|bwp|xyp|smp|swshp|svp|mep|pop\d+)$/;

export function setLogoIsShared(setId: string): boolean {
  return SHARED_LOGO.test(setId) || Object.hasOwn(PARENT_LOGOS, setId);
}
