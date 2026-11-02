import maskSets from "./mask-sets.json";
import type { MaskPlacement } from "./frame";

/**
 * Exact artwork masks for classic and reverse holo (made by scripts/holo/art-masks.ts): one
 * image per layout (a set's regular cards, or a special layout like LV.X shared across sets),
 * plus a small file per set naming each card's mask and, where its scan sits apart, the mask's
 * place on it. That file is fetched only when a card's holo turns on.
 */
const SETS = new Set<string>(maskSets.sets);
const IDENTITY = maskSets.identity as MaskPlacement;

/**
 * Card id → mask name, or [mask name, left, top, width, height] for a scan that sits apart, and
 * for cards of special layouts four more: the card's own artwork window, which the mask is
 * clipped to.
 */
type SetMasks = Record<string, string | (string | number)[]>;

const fetched = new Map<string, Promise<SetMasks | null>>();

function setMasks(setId: string): Promise<SetMasks | null> {
  let pending = fetched.get(setId);
  if (!pending) {
    pending = fetch(`/holo-masks/${encodeURIComponent(setId)}.json`)
      .then((res) => (res.ok ? (res.json() as Promise<SetMasks>) : null))
      .catch(() => null);
    fetched.set(setId, pending);
  }
  return pending;
}

/**
 * A mask image and where it sits on the card, and the card's own artwork window when the mask
 * is clipped to it: left, top, width and height in % of the card's width.
 */
export type ArtMask = { url: string; place: MaskPlacement; window: MaskPlacement | null };

/** Whether a card may have an exact mask (so the holo waits for it rather than flashing the era's window). */
export function mayHaveArtMask(setId: string): boolean {
  return SETS.has(setId);
}

export async function artMaskFor(cardId: string, setId: string): Promise<ArtMask | null> {
  if (!SETS.has(setId)) return null;
  const entry = (await setMasks(setId))?.[cardId];
  if (!entry) return null;
  const [name, ...numbers] = typeof entry === "string" ? [entry, ...IDENTITY] : entry;
  const values = numbers as number[];
  return {
    url: `/holo-masks/${encodeURIComponent(name as string)}.png`,
    place: values.slice(0, 4) as MaskPlacement,
    window: values.length >= 8 ? (values.slice(4, 8) as MaskPlacement) : null,
  };
}
