/**
 * Shapes of the catalog keys that appear in URLs (/cards/<id>, /sets/<id>, /illustrators/<slug>,
 * /pokemon/<slug>). Anything else cannot exist, so it is a 404 without a database query. This also
 * keeps hostile input (quotes, SQL fragments, path tricks) away from the database API, whose own
 * firewall would otherwise reject the request and turn a simple "not found" into an error page.
 */

/** TCGdex ids: letters, digits, dots, dashes, and the rare "!" or "%" (e.g. "sv03.5-199", "xy-P1!"). */
const CATALOG_ID = /^[A-Za-z0-9.!%-]{1,40}$/;
/** Our slugs: lowercase letters, digits and dashes (illustrator names can leave several in a row). */
const SLUG = /^[a-z0-9-]{1,120}$/;

export const isCatalogId = (value: string): boolean => CATALOG_ID.test(value);
export const isSlug = (value: string): boolean => SLUG.test(value);
