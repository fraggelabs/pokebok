/**
 * Card layout eras, for the artwork window that classic and reverse holo mask around
 * (holo.css, data-frame). Derived from the TCGdex set id; anything newer or unknown uses the
 * Sword & Shield / Scarlet & Violet / Mega Evolution layout.
 */
export type CardFrame = "wotc" | "ecard" | "ex" | "dp" | "hgss" | "bw" | "sm" | "modern";

const FRAMES: [RegExp, CardFrame][] = [
  [/^(base\d|basep|gym|neo|np|lc|si)/, "wotc"],
  [/^ecard/, "ecard"],
  [/^(ex\d|pop)/, "ex"],
  [/^(dp|pl)/, "dp"],
  [/^(hgss|col)/, "hgss"],
  [/^(bw|xy|g1|dc1)/, "bw"],
  [/^sm/, "sm"],
];

export function cardFrame(setId: string): CardFrame {
  return FRAMES.find(([pattern]) => pattern.test(setId))?.[1] ?? "modern";
}
