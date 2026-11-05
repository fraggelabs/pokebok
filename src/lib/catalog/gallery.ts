/**
 * Trainer Gallery and Galarian Gallery: subsets of a main set that TCGdex lists as sets of their
 * own, with the set they were printed in here as the value. All of their cards are full arts.
 */
export const GALLERY_PARENT_SETS: Readonly<Record<string, string>> = {
  swsh9tg: "swsh9",
  swsh10tg: "swsh10",
  swsh11tg: "swsh11",
  swsh12tg: "swsh12",
  "swsh12.5gg": "swsh12.5",
};

export function isGalleryCard(cardId: string): boolean {
  return Object.hasOwn(GALLERY_PARENT_SETS, cardId.slice(0, cardId.lastIndexOf("-")));
}
