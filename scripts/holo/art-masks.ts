/**
 * Exact artwork masks for classic and reverse holo, one per layout: a set's regular Pokémon
 * (Basic, and evolved with the portrait of the earlier stage), or a special layout shared across
 * sets (LV.X, Prime, SP, Paradox, Team Plasma…). Within a layout the frame, banners and portrait
 * frame print the same on every card of a type, while the artwork differs from card to card. So
 * the pixels that vary across the cards (of one type at a time, since frames are coloured by
 * type, or by the printed lines where types are too mixed) are the artwork, to the pixel, with
 * everything printed over it left out.
 *
 * Scans don't all sit the same way, so every card is first lined up with its layout (slid and
 * scaled until its frame matches), and the mask is worked out from the lined-up cards. Cards
 * whose scan sits differently get their own placement of the mask; scans that never line up keep
 * the era's artwork window.
 *
 *   npm run holo:masks -- --groups=sv06-basic,lvx --check   a few layouts, with overlays to look at
 *   npm run holo:masks                                        every layout
 *
 * Writes public/holo-masks/<layout>.png (alpha = foil) and <set>.json (each card's mask), and
 * src/lib/holo/mask-sets.json. Card images are cached in .cache/portraits/img.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { artMaskKind, type MaskPlacement } from "../../src/lib/holo/frame";

const IMG = path.join(process.cwd(), ".cache", "portraits", "img");
const CHECK = path.join(process.cwd(), ".cache", "portraits", "check");
/** Each group's result, so a partial run can keep the rest. */
const CACHE = path.join(process.cwd(), ".cache", "portraits", "groups");
const OUT = path.join(process.cwd(), "public", "holo-masks");
const MANIFEST = path.join(process.cwd(), "src", "lib", "holo", "mask-sets.json");

/** Work and output size: half of TCGdex's 600 × 825. */
const W = 300;
const H = 412;
/** Only the top of the card holds the artwork. */
const TOP = Math.round(H * 0.62);
/** The image is letterboxed in the 63:88 card: its top, in % of the card's width. */
const LETTERBOX = (100 * (88 / 63 - 825 / 600)) / 2;
/** One work pixel across and down, in % of the card's width (the work image squeezes 825 rows into 412). */
const UX = 100 / W;
const UY = ((825 / H) * 100) / 600;
/** The mask image's height at scale 1, in % of the card's width. */
const MASK_HEIGHT = (100 * 825) / 600;

/** Where the layout's mask lands on a card that sits by `f`: left, top, width, height (% of width). */
function placement(f: Fit, ax: number, ay: number): MaskPlacement {
  const round = (v: number) => Math.round(v * 100) / 100;
  return [
    round((ax * (1 - f.sx) + f.dx) * UX),
    round(LETTERBOX + (ay * (1 - f.sy) + f.dy) * UY),
    round(100 * f.sx),
    round(MASK_HEIGHT * f.sy),
  ];
}

const args = process.argv.slice(2);
const arg = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

type Card = {
  id: string;
  set_id: string;
  name: string;
  stage: string | null;
  suffix: string | null;
  rarity: string | null;
  types: string[] | null;
  base_url: string;
};
const typeOf = (c: Card) => c.types?.[0] ?? "?";
/** Platinum-era SP Pokémon (Zapdos G, Garchomp C, Infernape 4…) have their own frame. */
const SPECIAL = / (G|GL|FB|C|4|E4)$/;
/** Ancient and Future Pokémon (Scarlet & Violet) carry a banner over the artwork. */
const PARADOX =
  /^(Iron |Great Tusk|Scream Tail|Brute Bonnet|Flutter Mane|Slither Wing|Sandy Shocks|Roaring Moon|Walking Wake|Gouging Fire|Raging Bolt|Koraidon|Miraidon)/;
/** EX-era ☆ cards have their own frame. */
const STAR = /☆/;
/** Team Plasma cards (Plasma Storm, Freeze, Blast) have a blue frame and a badge over the artwork. */
const PLASMA_SETS = /^bw(8|9|10)$/;
/**
 * Layouts whose frames differ too much from set to set, or that print something different on
 * each card over the artwork (SP trainers' portraits), for the comparison to find the artwork:
 * they keep the era's artwork window for now.
 */
/**
 * Layouts pooled from many sets whose portrait of the earlier stage reaches up into the
 * artwork's bottom-left corner: it sits a little differently on each set's scans, so it varies
 * like artwork and is cut out from the lined-up cards' median instead (cutPortrait).
 */
const PORTRAIT_BELOW = new Set(["exera-ex-evolved"]);
/** Layouts whose artwork window has nothing printed over it (no portrait, banner or logo). */
const CLEAR = new Set(["star"]);
const DEFERRED = new Set(["lvx", "legend", "prime", "sp-basic", "sp-evolved"]);

const decoded = new Map<string, Buffer | null>();

/** Runs fn over items, 8 at a time (polite to TCGdex when images aren't cached yet). */
async function inBatches<T, R>(items: T[], fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += 8) out.push(...(await Promise.all(items.slice(i, i + 8).map(fn))));
  return out;
}

async function image(card: Card): Promise<Buffer | null> {
  if (decoded.has(card.id)) return decoded.get(card.id)!;
  const file = path.join(IMG, `${card.id}.webp`);
  let bytes: Buffer | null = null;
  try {
    bytes = await readFile(file);
  } catch {
    for (let attempt = 1; attempt <= 3 && !bytes; attempt++) {
      try {
        const res = await fetch(`${card.base_url}/high.webp`, {
          headers: { "User-Agent": "pokebok-holo (non-commercial fan site)" },
        });
        if (res.status === 404) break;
        if (res.ok) {
          bytes = Buffer.from(await res.arrayBuffer());
          await writeFile(file, bytes);
        }
      } catch {
        // retry
      }
      if (!bytes) await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
  const px = bytes ? await sharp(bytes).resize(W, H, { fit: "fill" }).removeAlpha().raw().toBuffer() : null;
  decoded.set(card.id, px);
  return px;
}

/** Edge strength (Sobel on grey), the same whatever colour a type's frame is printed in. */
const edgesOf = new Map<Buffer, Float32Array>();
function edges(px: Buffer): Float32Array {
  const known = edgesOf.get(px);
  if (known) return known;
  const grey = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) grey[i] = 0.299 * px[i * 3] + 0.587 * px[i * 3 + 1] + 0.114 * px[i * 3 + 2];
  const g = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const p = (dx: number, dy: number) => grey[(y + dy) * W + x + dx];
      const gx = p(1, -1) + 2 * p(1, 0) + p(1, 1) - p(-1, -1) - 2 * p(-1, 0) - p(-1, 1);
      const gy = p(-1, 1) + 2 * p(0, 1) + p(1, 1) - p(-1, -1) - 2 * p(0, -1) - p(1, -1);
      g[y * W + x] = Math.hypot(gx, gy);
    }
  edgesOf.set(px, g);
  return g;
}

/** How a card sits relative to its set: slid by (dx, dy) and scaled by s about (ax, ay). */
/** Scans can be stretched a little more one way than the other, so width and height scale apart. */
type Fit = { dx: number; dy: number; sx: number; sy: number };
const SAME: Fit = { dx: 0, dy: 0, sx: 1, sy: 1 };

/** The card resampled into its set's position. */
function lineUp(px: Buffer, f: Fit, ax: number, ay: number): Buffer {
  if (f.dx === 0 && f.dy === 0 && f.sx === 1 && f.sy === 1) return px;
  const out = Buffer.alloc(px.length);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const sx = Math.min(W - 1, Math.max(0, Math.round(ax + (x - ax) * f.sx + f.dx)));
      const sy = Math.min(H - 1, Math.max(0, Math.round(ay + (y - ay) * f.sy + f.dy)));
      const i = (y * W + x) * 3;
      const j = (sy * W + sx) * 3;
      out[i] = px[j];
      out[i + 1] = px[j + 1];
      out[i + 2] = px[j + 2];
    }
  return out;
}

/** Per-pixel spread (standard deviation, averaged over R, G, B) across a group of cards. */
function spread(group: Buffer[]): Float32Array {
  const s = new Float32Array(W * TOP);
  for (let i = 0; i < W * TOP; i++) {
    let total = 0;
    for (let c = 0; c < 3; c++) {
      let m = 0;
      let q = 0;
      for (const px of group) {
        const v = px[i * 3 + c];
        m += v;
        q += v * v;
      }
      m /= group.length;
      total += Math.sqrt(Math.max(q / group.length - m * m, 0));
    }
    s[i] = total / 3;
  }
  return s;
}

/** Per-pixel median edge strength across cards (printed lines stay, artwork averages out). */
function medianEdges(group: Buffer[]): Float32Array {
  const gs = group.map(edges);
  const out = new Float32Array(W * TOP);
  const vals = new Array<number>(gs.length);
  for (let i = 0; i < W * TOP; i++) {
    for (let n = 0; n < gs.length; n++) vals[n] = gs[n][i];
    vals.sort((a, b) => a - b);
    out[i] = vals[Math.floor(vals.length / 2)];
  }
  return out;
}

/** Per-pixel spread of edge strength across cards (scaled to about 0..255), whatever their colours. */
function edgeSpread(group: Buffer[]): Float32Array {
  const gs = group.map(edges);
  const s = new Float32Array(W * TOP);
  for (let i = 0; i < W * TOP; i++) {
    let m = 0;
    let q = 0;
    for (const g of gs) {
      m += g[i];
      q += g[i] * g[i];
    }
    m /= gs.length;
    s[i] = Math.min(255, Math.sqrt(Math.max(q / gs.length - m * m, 0)) / 4);
  }
  return s;
}

/** Otsu's threshold of a set of values in 0..255. */
function otsu(values: Float32Array): number {
  const hist = new Array(256).fill(0);
  for (const v of values) hist[Math.min(255, Math.round(v))]++;
  const total = values.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0;
  let wB = 0;
  let best = 0;
  let threshold = 0;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const between = wB * wF * (sumB / wB - (sum - sumB) / wF) ** 2;
    if (between > best) {
      best = between;
      threshold = t;
    }
  }
  return threshold;
}

/** Pixels connected (4-way) to a start pixel within a binary image. */
function component(bin: Uint8Array, start: number): Uint8Array {
  const out = new Uint8Array(bin.length);
  if (!bin[start]) return out;
  const stack = [start];
  out[start] = 1;
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % W;
    for (const j of [i - 1, i + 1, i - W, i + W]) {
      if (j < 0 || j >= bin.length || out[j] || !bin[j]) continue;
      if ((j === i - 1 && x === 0) || (j === i + 1 && x === W - 1)) continue;
      out[j] = 1;
      stack.push(j);
    }
  }
  return out;
}

/** 3 × 3 majority filter: removes speckle along edges and in text. */
function majority(bin: Uint8Array): Uint8Array {
  const out = new Uint8Array(bin.length);
  for (let y = 1; y < TOP - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) n += bin[(y + dy) * W + x + dx];
      out[y * W + x] = n >= 5 ? 1 : 0;
    }
  return out;
}

/** steady: frame pixels that print the same on every card (not the portrait's picture or names). */
type Artwork = {
  art: Uint8Array;
  steady: Uint8Array;
  top: number;
  bottom: number;
  left: number;
  right: number;
};

/**
 * The artwork: pixels that vary more than the frame does, smoothed, the one region that holds
 * the middle of the artwork, kept to the artwork window's rectangle, with holes filled.
 */
function artwork(groups: Buffer[][], toBorder = false): Artwork | null {
  // One group means the cards' types are too mixed to compare type by type (special layouts,
  // small sets): colour then also varies on the type-coloured frame, so the artwork window is
  // found from where the printed lines vary instead, and colour is used only inside it.
  const mixed = groups.length === 1;
  const spreads = groups.map(spread);
  const median = new Float32Array(W * TOP);
  for (let i = 0; i < W * TOP; i++) {
    const vals = spreads.map((s) => s[i]).sort((a, b) => a - b);
    median[i] = vals[Math.floor(vals.length / 2)];
  }
  const t = otsu(median);
  const raw = new Uint8Array(W * TOP);
  for (let i = 0; i < raw.length; i++) raw[i] = median[i] > t ? 1 : 0;
  const lines = mixed ? edgeSpread(groups[0]) : null;
  const tl = lines ? otsu(lines) : 0;
  const rectRaw = lines ? Uint8Array.from(lines, (v) => (v > tl ? 1 : 0)) : raw;
  if (lines) {
    // Mixed types: a type-coloured frame varies in colour but its lines stay put, and printed
    // names and bars vary in lines but not much in colour; artwork varies in both. Lines are
    // sparse in smooth artwork, so they count within a few pixels.
    const near = new Uint8Array(raw.length);
    const R = 4;
    for (let y = 0; y < TOP; y++)
      for (let x = 0; x < W; x++) {
        if (!rectRaw[y * W + x]) continue;
        for (let dy = -R; dy <= R; dy++)
          for (let dx = -R; dx <= R; dx++) {
            const yy = y + dy;
            const xx = x + dx;
            if (yy >= 0 && yy < TOP && xx >= 0 && xx < W) near[yy * W + xx] = 1;
          }
      }
    for (let i = 0; i < raw.length; i++) raw[i] &= near[i];
  }
  const cy = Math.round(TOP * 0.45);
  const cx = Math.round(W * 0.55);
  const art = component(majority(majority(raw)), cy * W + cx);
  // Card names and HP vary too, and on some layouts touch the artwork; the artwork window is a
  // rectangle bounded by a thin printed line, so keep to it. From the middle, walk out until a
  // row (or column) is mostly frame, before smoothing (which would wipe out the line).
  const x0 = Math.round(W * 0.3);
  const x1 = Math.round(W * 0.85);
  const y0 = cy - Math.round(H * 0.12);
  const y1 = cy + Math.round(H * 0.08);
  const frameRow = (y: number) => {
    let n = 0;
    for (let x = x0; x < x1; x++) n += rectRaw[y * W + x] ? 0 : 1;
    return n / (x1 - x0) > 0.7;
  };
  const frameCol = (x: number) => {
    let n = 0;
    for (let y = y0; y < y1; y++) n += rectRaw[y * W + x] ? 0 : 1;
    return n / (y1 - y0) > 0.7;
  };
  let top = cy;
  while (top > 0 && !frameRow(top - 1)) top--;
  let bottom = cy;
  while (bottom < TOP - 1 && !frameRow(bottom + 1)) bottom++;
  let left = cx;
  while (left > 0 && !frameCol(left - 1)) left--;
  let right = cx;
  while (right < W - 1 && !frameCol(right + 1)) right++;
  if (mixed || toBorder) {
    // Mixed and pooled groups vary too little (or too much, with scans stretched apart) near
    // the edges to find them this way, so each side moves
    // to the printed border line itself: the median card's edge strength along the side peaks
    // there. Within reach, the innermost strong peak (the artwork's side of the border).
    const median = medianEdges(groups.flat().slice(0, 60));
    const along = (horizontal: boolean, at: number) => {
      let s = 0;
      let n = 0;
      if (horizontal)
        for (let x = left + (right - left) * 0.15; x < right - (right - left) * 0.15; x++, n++)
          s += median[at * W + Math.round(x)];
      else
        for (let y = top + (bottom - top) * 0.15; y < bottom - (bottom - top) * 0.15; y++, n++)
          s += median[Math.round(y) * W + at];
      return n ? s / n : 0;
    };
    const snap = (horizontal: boolean, from: number, inward: 1 | -1, limit: number) => {
      const scores: [number, number][] = [];
      for (let d = -10; d <= 10; d++) {
        const at = from + d;
        if (at < 1 || at >= limit - 1) continue;
        scores.push([at, along(horizontal, at)]);
      }
      const peak = Math.max(...scores.map(([, s]) => s));
      // Innermost line at least 70% as strong as the strongest; the artwork starts past it.
      const strong = scores.filter(([, s]) => s >= peak * 0.7).map(([at]) => at);
      const line = inward === 1 ? Math.max(...strong) : Math.min(...strong);
      return line + inward;
    };
    top = snap(true, top, 1, TOP);
    bottom = snap(true, bottom, -1, TOP);
    left = snap(false, left, 1, W);
    right = snap(false, right, -1, W);
  }
  for (let y = 0; y < TOP; y++)
    for (let x = 0; x < W; x++) if (y < top || y > bottom || x < left || x > right) art[y * W + x] = 0;
  let area = 0;
  for (const v of art) area += v;
  // An artwork window is a large share of the card's top; anything else means the scans don't line up.
  if (area < W * TOP * 0.25) return null;
  // Fill holes: background not reachable from the border.
  const outside = new Uint8Array(art.length);
  const stack: number[] = [];
  for (let x = 0; x < W; x++) stack.push(x, (TOP - 1) * W + x);
  for (let y = 0; y < TOP; y++) stack.push(y * W, y * W + W - 1);
  while (stack.length) {
    const i = stack.pop()!;
    if (outside[i] || art[i]) continue;
    outside[i] = 1;
    const x = i % W;
    if (x > 0) stack.push(i - 1);
    if (x < W - 1) stack.push(i + 1);
    if (i >= W) stack.push(i - W);
    if (i + W < art.length) stack.push(i + W);
  }
  for (let i = 0; i < art.length; i++) if (!outside[i]) art[i] = 1;
  const steady = new Uint8Array(art.length);
  for (let i = 0; i < steady.length; i++)
    steady[i] = (lines ? lines[i] < tl * 0.5 : median[i] < t * 0.5) ? 1 : 0;
  return { art, steady, top, bottom, left, right };
}

/** The frame around and inside the artwork window (portrait, banners): what cards are lined up by. */
function frameBand({ art, steady, top, bottom, left, right }: Artwork): number[] {
  const band: number[] = [];
  for (let y = Math.max(0, top - 6); y <= Math.min(TOP - 1, bottom + 6); y++)
    for (let x = Math.max(0, left - 6); x <= Math.min(W - 1, right + 6); x++) {
      const i = y * W + x;
      if (art[i] || !steady[i]) continue;
      const inside = y >= top && y <= bottom && x >= left && x <= right;
      const nearEdge =
        Math.min(Math.abs(y - top), Math.abs(y - bottom), Math.abs(x - left), Math.abs(x - right)) <= 6;
      if (inside || nearEdge) band.push(i);
    }
  return band;
}

/** Per-pixel median edge strength over the band, for a group of (lined-up) cards. */
function medianOf(gs: Float32Array[], band: number[]): Float32Array {
  const m = new Float32Array(band.length);
  const vals = new Array<number>(gs.length);
  band.forEach((i, k) => {
    for (let n = 0; n < gs.length; n++) vals[n] = gs[n][i];
    vals.sort((p, q) => p - q);
    m[k] = vals[Math.floor(vals.length / 2)];
  });
  return m;
}

/**
 * How unlike the reference frame a card is, placed by `f`: 1 − correlation (×100) of edge
 * strength, so neither a scan's colour grading nor a type's frame colour counts, only where
 * the printed lines are.
 */
function unlike(g: Float32Array, ref: Float32Array, band: number[], f: Fit, ax: number, ay: number): number {
  let n = 0;
  let sa = 0;
  let sb = 0;
  let saa = 0;
  let sbb = 0;
  let sab = 0;
  for (let k = 0; k < band.length; k++) {
    const x = Math.round(ax + ((band[k] % W) - ax) * f.sx + f.dx);
    const y = Math.round(ay + (Math.floor(band[k] / W) - ay) * f.sy + f.dy);
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const p = g[y * W + x];
    const r = ref[k];
    n++;
    sa += p;
    sb += r;
    saa += p * p;
    sbb += r * r;
    sab += p * r;
  }
  const cov = sab - (sa * sb) / n;
  const va = saa - (sa * sa) / n;
  const vb = sbb - (sb * sb) / n;
  return va > 0 && vb > 0 ? (1 - cov / Math.sqrt(va * vb)) * 100 : 100;
}

/**
 * How differently a lined-up card's frame is printed from the other cards of its type (null for
 * types with fewer than 3 cards): each colour channel normalised over the band (so a scan's
 * grading doesn't count), then the mean difference from the type's median. Another layout
 * (Team Plasma's blue frame, SP and Future banners) stands out here even where edges line up.
 */
function colourOdd(
  placed: { card: Card; px: Buffer; fit: Fit }[],
  band: number[],
  ax: number,
  ay: number,
): (number | null)[] {
  const norm = placed.map((p) => {
    const px = lineUp(p.px, p.fit, ax, ay);
    const v = new Float32Array(band.length * 3);
    for (let ch = 0; ch < 3; ch++) {
      let m = 0;
      let q = 0;
      for (const i of band) {
        m += px[i * 3 + ch];
        q += px[i * 3 + ch] ** 2;
      }
      m /= band.length;
      const sd = Math.sqrt(Math.max(q / band.length - m * m, 1));
      band.forEach((i, k) => (v[k * 3 + ch] = (px[i * 3 + ch] - m) / sd));
    }
    return v;
  });
  const byType = new Map<string, number[]>();
  placed.forEach((p, n) => byType.set(typeOf(p.card), [...(byType.get(typeOf(p.card)) ?? []), n]));
  const out: (number | null)[] = placed.map(() => null);
  for (const members of byType.values()) {
    if (members.length < 3) continue;
    const med = new Float32Array(band.length * 3);
    const vals = new Array<number>(members.length);
    for (let k = 0; k < med.length; k++) {
      members.forEach((n, j) => (vals[j] = norm[n][k]));
      vals.sort((a, b) => a - b);
      med[k] = vals[Math.floor(vals.length / 2)];
    }
    for (const n of members) {
      let d = 0;
      for (let k = 0; k < med.length; k++) d += Math.abs(norm[n][k] - med[k]);
      out[n] = (d / med.length) * 100;
    }
  }
  return out;
}

type Placed = { card: Card; px: Buffer; fit: Fit; unlike: number };

/** Lines every card up with the median card of its type (or of all, for rare types). */
function placeAll(loaded: { card: Card; px: Buffer; fit: Fit }[], result: Artwork, wide: boolean): Placed[] {
  const band = frameBand(result);
  const ax = (result.left + result.right) / 2;
  const ay = (result.top + result.bottom) / 2;
  const linedUp = loaded.map((l) => edges(lineUp(l.px, l.fit, ax, ay)));
  const all = medianOf(linedUp, band);
  const byType = new Map<string, Float32Array[]>();
  loaded.forEach((l, n) => byType.set(typeOf(l.card), [...(byType.get(typeOf(l.card)) ?? []), linedUp[n]]));
  const typeMedian = new Map(
    [...byType].filter(([, pxs]) => pxs.length >= 3).map(([t, pxs]) => [t, medianOf(pxs, band)] as const),
  );
  return loaded.map((l) => {
    const ref = typeMedian.get(typeOf(l.card)) ?? all;
    const g = edges(l.px);
    const before = unlike(g, ref, band, l.fit, ax, ay);
    let best = { ...l.fit, d: before };
    const passes: [number, number, number, number][] = wide
      ? [
          [8, 2, 0.03, 0.015],
          [2, 0.5, 0.01, 0.005],
        ]
      : [[1, 0.5, 0.005, 0.005]];
    for (const [range, step, srange, sstep] of passes) {
      const start = { ...best };
      for (let dx = -range; dx <= range + 1e-9; dx += step)
        for (let dy = -range; dy <= range + 1e-9; dy += step)
          for (let dsx = -srange; dsx <= srange + 1e-9; dsx += sstep)
            for (let dsy = -srange; dsy <= srange + 1e-9; dsy += sstep) {
              const f = { dx: start.dx + dx, dy: start.dy + dy, sx: start.sx + dsx, sy: start.sy + dsy };
              const d = unlike(g, ref, band, f, ax, ay);
              if (d < best.d) best = { ...f, d };
            }
    }
    // Move a card only when that clearly lines it up better: noise in old scans can make a
    // small shift look a little better when it isn't.
    if (best.d > before * 0.85) return { card: l.card, px: l.px, fit: l.fit, unlike: before };
    return {
      card: l.card,
      px: l.px,
      fit: { dx: best.dx, dy: best.dy, sx: best.sx, sy: best.sy },
      unlike: best.d,
    };
  });
}

/** Up to 12 cards per type (frames are coloured by type), groups of at least 3. */
function typeGroups(cards: Buffer[], of: Card[]): Buffer[][] {
  const byType = new Map<string, Buffer[]>();
  of.forEach((c, n) => {
    const group = byType.get(typeOf(c)) ?? [];
    if (group.length < 12) byType.set(typeOf(c), [...group, cards[n]]);
  });
  return [...byType.values()].filter((g) => g.length >= 3);
}

/** Mask PNG: alpha 255 on the artwork, edges softened by half a pixel. */
async function writeMask(art: Uint8Array, file: string) {
  const alpha = Buffer.alloc(W * H);
  for (let i = 0; i < art.length; i++) alpha[i] = art[i] ? 255 : 0;
  const soft = await sharp(alpha, { raw: { width: W, height: H, channels: 1 } })
    .blur(0.5)
    .extractChannel(0)
    .raw()
    .toBuffer();
  const rgba = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) rgba[i * 4 + 3] = soft[i];
  await sharp(rgba, { raw: { width: W, height: H, channels: 4 } })
    .png({ compressionLevel: 9, palette: true })
    .toFile(file);
}

/** A card with its set's mask tinted over it where the mask lands, for checking by eye. */
async function writeCheck(art: Uint8Array, p: Placed, ax: number, ay: number, file: string) {
  const out = Buffer.from(p.px);
  for (let y = 0; y < TOP; y++)
    for (let x = 0; x < W; x++) {
      if (!art[y * W + x]) continue;
      const sx = Math.round(ax + (x - ax) * p.fit.sx + p.fit.dx);
      const sy = Math.round(ay + (y - ay) * p.fit.sy + p.fit.dy);
      if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
      const i = (sy * W + sx) * 3;
      out[i] = Math.round(out[i] * 0.45 + 255 * 0.55);
      out[i + 1] = Math.round(out[i + 1] * 0.45);
      out[i + 2] = Math.round(out[i + 2] * 0.45 + 200 * 0.55);
    }
  await sharp(out, { raw: { width: W, height: H, channels: 3 } })
    .extract({ left: 0, top: 0, width: W, height: TOP })
    .png()
    .toFile(file);
}

/**
 * Which mask a card's artwork follows: its set's regular layout (Basic, or evolved with the
 * portrait of the earlier stage), or a special layout shared across sets, whose cards are
 * pooled and lined up together. null: not foiled like this (full arts, V, GX…).
 */
function layoutOf(c: Card): string | null {
  const byStage =
    c.stage === "Stage1" || c.stage === "Stage2" || c.stage === "RESTORED" ? "evolved" : "basic";
  if (c.rarity === "rare-holo-lv-x") return "lvx";
  // HeartGold & SoulSilver print the earlier stage outside the artwork: one layout for all.
  if (c.suffix === "Prime") return "prime";
  if (c.suffix === "Legend") return "legend";
  if (c.rarity === "pikachu-rare") return "pikachu";
  // Name-based layouts apply to regular prints (not their ex, full art or other versions).
  const plain = !c.rarity || ["common", "uncommon", "rare", "holo-rare", "rare-holo"].includes(c.rarity);
  if (plain && (c.suffix === "SP" || (!c.suffix && SPECIAL.test(c.name)))) return `sp-${byStage}`;
  if (plain && !c.suffix && /^sv/.test(c.set_id) && PARADOX.test(c.name)) return `paradox-${byStage}`;
  if (plain && !c.suffix && STAR.test(c.name)) return "star";
  // TCGdex writes some of them "EX" (POP), and Celebrations reprints two (Mew ex, Gardevoir ex).
  const exEra = /^(ex\d|pop)/.test(c.set_id) || (c.set_id === "cel25cc" && / ex$/.test(c.name));
  // Evolved ones print the portrait of the earlier stage over the artwork's bottom-left corner.
  if (exEra && (c.suffix === "ex" || c.suffix === "EX"))
    return c.stage ? `exera-ex-${byStage}` : "exera-ex-unknown";
  const kind = artMaskKind({ stage: c.stage, suffix: c.suffix, rarity: c.rarity });
  if (!kind) return null;
  // POP Series sets are too small on their own: POP 1–5 share the EX-era layout, 6–9 the
  // Diamond & Pearl one.
  if (/^pop[1-5]$/.test(c.set_id)) return `pop-ex-${kind}`;
  if (/^pop[6-9]$/.test(c.set_id)) return `pop-dp-${kind}`;
  return `${c.set_id}-${kind}`;
}

/**
 * Fills specks in the artwork: gaps of a few pixels (where a handful of cards happened to match)
 * become artwork, while the portrait, banners and badges (far larger) stay out. Only inside the
 * artwork window.
 */
function fillSpecks(r: Artwork) {
  const { art, top, bottom, left, right } = r;
  const seen = new Uint8Array(art.length);
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      const start = y * W + x;
      if (art[start] || seen[start]) continue;
      const blob = [start];
      seen[start] = 1;
      for (let n = 0; n < blob.length && blob.length <= 60; n++) {
        const i = blob[n];
        const bx = i % W;
        const by = Math.floor(i / W);
        for (const [nx, ny] of [
          [bx - 1, by],
          [bx + 1, by],
          [bx, by - 1],
          [bx, by + 1],
        ]) {
          if (nx < left || nx > right || ny < top || ny > bottom) continue;
          const j = ny * W + nx;
          if (art[j] || seen[j]) continue;
          seen[j] = 1;
          blob.push(j);
        }
      }
      if (blob.length <= 60) for (const i of blob) art[i] = 1;
    }
}

/**
 * Edge profiles of a card around each side of the artwork window, where its placement puts
 * them: for offsets −R..R (work pixels, half steps) across the side, the mean edge strength along
 * the middle of that side. Order: top, bottom, left, right.
 */
const R = 8;
function sideProfiles(px: Buffer, f: Fit, r: Artwork, ax: number, ay: number): number[][] {
  const g = edges(px);
  const at = (x: number, y: number) => {
    const xi = Math.round(x);
    const yi = Math.round(y);
    return xi < 0 || yi < 0 || xi >= W || yi >= H ? 0 : g[yi * W + xi];
  };
  const mapX = (x: number) => ax + (x - ax) * f.sx + f.dx;
  const mapY = (y: number) => ay + (y - ay) * f.sy + f.dy;
  const span = (a: number, b: number) => {
    const out: number[] = [];
    for (let t = a + (b - a) * 0.2; t <= a + (b - a) * 0.8; t += 1) out.push(t);
    return out;
  };
  const xs = span(r.left, r.right);
  const ys = span(r.top, r.bottom);
  const offsets: number[] = [];
  for (let o = -R; o <= R; o += 0.5) offsets.push(o);
  const row = (y: number) =>
    offsets.map((o) => xs.reduce((s, x) => s + at(mapX(x), mapY(y) + o), 0) / xs.length);
  const col = (x: number) =>
    offsets.map((o) => ys.reduce((s, y) => s + at(mapX(x) + o, mapY(y)), 0) / ys.length);
  return [row(r.top), row(r.bottom), col(r.left), col(r.right)];
}

/**
 * Fine-tunes each card so the mask's edges land on its own artwork window. The group's median
 * edge profile across each side is the reference (the printed border lines, as they sit at the
 * mask's edge); each card's own profile is slid against it, and where it matches best shows how
 * far that card's border sits from the mask's edge. Cards off by a pixel or more are shifted and
 * stretched by the difference.
 */
function snapToEdges(placed: Placed[], r: Artwork) {
  const ax = (r.left + r.right) / 2;
  const ay = (r.top + r.bottom) / 2;
  const profiles = placed.map((p) => sideProfiles(p.px, p.fit, r, ax, ay));
  const steps = profiles[0][0].length;
  const reference = [0, 1, 2, 3].map((side) =>
    Array.from({ length: steps }, (_, k) => {
      const v = profiles.map((pr) => pr[side][k]).sort((a, b) => a - b);
      return v[Math.floor(v.length / 2)];
    }),
  );
  // Best shift (in half steps) of a card's profile against the reference, by correlation.
  const shift = (own: number[], ref: number[]) => {
    const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
    let best = -Infinity;
    let at = 0;
    for (let d = -8; d <= 8; d++) {
      const a: number[] = [];
      const b: number[] = [];
      for (let k = 0; k < steps; k++) {
        const j = k + d;
        if (j < 0 || j >= steps) continue;
        a.push(own[j]);
        b.push(ref[k]);
      }
      const ma = mean(a);
      const mb = mean(b);
      let cov = 0;
      let va = 0;
      let vb = 0;
      for (let k = 0; k < a.length; k++) {
        cov += (a[k] - ma) * (b[k] - mb);
        va += (a[k] - ma) ** 2;
        vb += (b[k] - mb) ** 2;
      }
      const c = va > 0 && vb > 0 ? cov / Math.sqrt(va * vb) : -1;
      if (c > best) {
        best = c;
        at = d;
      }
    }
    return { offset: at / 2, match: best };
  };
  let moved = 0;
  placed.forEach((p, n) => {
    const found = [0, 1, 2, 3].map((side) => shift(profiles[n][side], reference[side]));
    // Only where every side's border is clearly found.
    if (found.some((s) => s.match < 0.6)) return;
    const [eTop, eBottom, eLeft, eRight] = found.map((s) => s.offset);
    const worst = Math.max(Math.abs(eTop), Math.abs(eBottom), Math.abs(eLeft), Math.abs(eRight));
    if (worst < 0.5) return;
    const f = p.fit;
    const l = ax + (r.left - ax) * f.sx + f.dx + eLeft;
    const rt = ax + (r.right - ax) * f.sx + f.dx + eRight;
    const t = ay + (r.top - ay) * f.sy + f.dy + eTop;
    const b = ay + (r.bottom - ay) * f.sy + f.dy + eBottom;
    const sx = (rt - l) / (r.right - r.left);
    const sy = (b - t) / (r.bottom - r.top);
    p.fit = { sx, sy, dx: l - ax - (r.left - ax) * sx, dy: t - ay - (r.top - ay) * sy };
    moved++;
  });
  return moved;
}

/**
 * For small or mixed groups, whose variation is too thin near the window's edges to trust:
 * the whole window is artwork except what is printed over it in solid shapes (portrait,
 * banners, logos). Gaps no thicker than a few pixels (stray strips and specks along the edges)
 * are filled; thick ones stay out.
 */
function fillThin(r: Artwork, thickness = 3) {
  const { art, top, bottom, left, right } = r;
  const inside = (x: number, y: number) => x >= left && x <= right && y >= top && y <= bottom;
  // A gap pixel survives erosion if a (2t+1)² square around it is all gap (inside the window).
  const core = new Uint8Array(art.length);
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      let all = true;
      for (let dy = -thickness; dy <= thickness && all; dy++)
        for (let dx = -thickness; dx <= thickness && all; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (inside(xx, yy) && art[yy * W + xx]) all = false;
        }
      if (all && !art[y * W + x]) core[y * W + x] = 1;
    }
  // Gap regions that contain a core are thick; the rest are filled.
  const seen = new Uint8Array(art.length);
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      const start = y * W + x;
      if (art[start] || seen[start]) continue;
      const blob = [start];
      seen[start] = 1;
      let thick = false;
      for (let n = 0; n < blob.length; n++) {
        const i = blob[n];
        if (core[i]) thick = true;
        const bx = i % W;
        const by = Math.floor(i / W);
        for (const [nx, ny] of [
          [bx - 1, by],
          [bx + 1, by],
          [bx, by - 1],
          [bx, by + 1],
        ]) {
          if (!inside(nx, ny)) continue;
          const j = ny * W + nx;
          if (art[j] || seen[j]) continue;
          seen[j] = 1;
          blob.push(j);
        }
      }
      // Small islands too (patches of artwork that happened to look alike): what is printed over
      // the artwork (portrait, banners, logos) covers far more.
      // A compact cut-out at the window's edge is something printed over it (the top of a
      // portrait reaching into the artwork); stray strips along an edge are long and thin.
      const xs = blob.map((i) => i % W);
      const ys = blob.map((i) => Math.floor(i / W));
      const bw = Math.max(...xs) - Math.min(...xs) + 1;
      const bh = Math.max(...ys) - Math.min(...ys) + 1;
      const atEdge =
        Math.min(...xs) <= left ||
        Math.max(...xs) >= right ||
        Math.min(...ys) <= top ||
        Math.max(...ys) >= bottom;
      const printed = atEdge && blob.length >= 40 && Math.max(bw, bh) / Math.min(bw, bh) < 8;
      if (!printed && (!thick || blob.length < 120)) for (const i of blob) art[i] = 1;
    }
}

/**
 * A card's own artwork window, in its work pixels (left, top, right, bottom edges): each side
 * starts where its placement puts the group's window, then moves to the clear printed
 * line nearest to it, the boundary between the artwork and its border. Straight and exact for
 * this card, whatever the group's statistics near the edges.
 */
function cardWindow(
  px: Buffer,
  f: Fit,
  r: Artwork,
  bias: [number, number, number, number] = [0, 0, 0, 0],
): [number, number, number, number] {
  const ax = (r.left + r.right) / 2;
  const ay = (r.top + r.bottom) / 2;
  const g = edges(px);
  const at = (x: number, y: number) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    if (x0 < 0 || y0 < 0 || x0 >= W - 1 || y0 >= H - 1) return 0;
    const fx = x - x0;
    const fy = y - y0;
    return (
      g[y0 * W + x0] * (1 - fx) * (1 - fy) +
      g[y0 * W + x0 + 1] * fx * (1 - fy) +
      g[(y0 + 1) * W + x0] * (1 - fx) * fy +
      g[(y0 + 1) * W + x0 + 1] * fx * fy
    );
  };
  const mapX = (x: number) => ax + (x - ax) * f.sx + f.dx;
  const mapY = (y: number) => ay + (y - ay) * f.sy + f.dy;
  const L = mapX(r.left) + bias[0];
  const Rr = mapX(r.right + 1) + bias[2];
  const T = mapY(r.top) + bias[1];
  const B = mapY(r.bottom + 1) + bias[3];
  const along = (a: number, b: number) => {
    const out: number[] = [];
    for (let t = a + (b - a) * 0.2; t <= a + (b - a) * 0.8; t += 1) out.push(t);
    return out;
  };
  const ys = along(T, B);
  const xs = along(L, Rr);
  // Profile across a side: offsets from the predicted line, mean edge strength along it.
  const side = (predicted: number, vertical: boolean) => {
    const samples: [number, number][] = [];
    // Close by only: the border strip's outer line is a few pixels further out.
    for (let o = -8; o <= 8; o += 0.5) {
      const pos = predicted + o;
      const v = vertical
        ? ys.reduce((s, y) => s + at(pos - 0.5, y), 0) / ys.length
        : xs.reduce((s, x) => s + at(x, pos - 0.5), 0) / xs.length;
      samples.push([pos, v]);
    }
    const peak = Math.max(...samples.map(([, v]) => v));
    const peaks = samples.filter(
      ([, v], i) => v >= peak * 0.5 && v >= (samples[i - 1]?.[1] ?? 0) && v >= (samples[i + 1]?.[1] ?? 0),
    );
    if (!peaks.length) return predicted;
    // The line nearest where the group puts it: lines in the artwork near its edge are farther.
    return peaks.reduce(
      (best, [p]) => (Math.abs(p - predicted) < Math.abs(best - predicted) ? p : best),
      peaks[0][0],
    );
  };
  return [side(L, true), side(T, false), side(Rr, true), side(B, false)];
}

/**
 * Carries the mask's edge rows and columns a few pixels out past the window, so that clipped
 * to a card's own window (which may sit a little further out) it still covers to the edge.
 * Shapes cut out at the edge (a portrait) carry out as cut-outs.
 */
function extendPastWindow(r: Artwork, by = 10) {
  const { art, top, bottom, left, right } = r;
  for (let y = Math.max(0, top - by); y < top; y++)
    for (let x = left; x <= right; x++) art[y * W + x] = art[top * W + x];
  for (let y = bottom + 1; y <= Math.min(TOP - 1, bottom + by); y++)
    for (let x = left; x <= right; x++) art[y * W + x] = art[bottom * W + x];
  for (let y = Math.max(0, top - by); y <= Math.min(TOP - 1, bottom + by); y++) {
    for (let x = Math.max(0, left - by); x < left; x++) art[y * W + x] = art[y * W + left];
    for (let x = right + 1; x <= Math.min(W - 1, right + by); x++) art[y * W + x] = art[y * W + right];
  }
}

/** A card's own window, as left, top, width, height in % of the card's width. */
function windowPlacement([l, t, r, b]: [number, number, number, number]): MaskPlacement {
  const round = (v: number) => Math.round(v * 100) / 100;
  return [round(l * UX), round(LETTERBOX + t * UY), round((r - l) * UX), round((b - t) * UY)];
}

/** Per side (left, top, right, bottom), how far the inner border line sits from the group's window edge. */
function innerBorderBias(placed: Placed[], r: Artwork): [number, number, number, number] {
  const ax = (r.left + r.right) / 2;
  const ay = (r.top + r.bottom) / 2;
  const profiles = placed.map((p) => sideProfiles(p.px, p.fit, r, ax, ay));
  const steps = profiles[0][0].length;
  // sideProfiles: top, bottom, left, right; offsets −R…R in half steps, positive = down/right.
  const median = [0, 1, 2, 3].map((sideIndex) =>
    Array.from({ length: steps }, (_, k) => {
      const v = profiles.map((pr) => pr[sideIndex][k]).sort((a, b) => a - b);
      return v[Math.floor(v.length / 2)];
    }),
  );
  const inner = (profile: number[], inward: 1 | -1) => {
    const peak = Math.max(...profile);
    const peaks = profile
      .map((v, k) => [k / 2 - R, v] as const)
      .filter(([, v], k) => v >= peak * 0.6 && v >= (profile[k - 1] ?? 0) && v >= (profile[k + 1] ?? 0));
    if (!peaks.length) return 0;
    const at = inward === 1 ? Math.max(...peaks.map(([o]) => o)) : Math.min(...peaks.map(([o]) => o));
    // The line's own half-pixel width puts the artwork's first pixel just past it.
    return at + inward * 0.5;
  };
  return [inner(median[2], 1), inner(median[0], 1), inner(median[3], -1), inner(median[1], -1)];
}

/**
 * Cuts the portrait's top out of the mask: on the median of the lined-up cards it is a light
 * disc against darker artwork. Flood-filled from the window's bottom edge, above the portrait,
 * over pixels lighter than halfway between the two.
 */
function cutPortrait(r: Artwork, placed: Placed[]) {
  const ax = (r.left + r.right) / 2;
  const ay = (r.top + r.bottom) / 2;
  const lined = placed.map((p) => lineUp(p.px, p.fit, ax, ay));
  const grey = new Float32Array(W * TOP);
  const vals: number[] = [];
  for (let i = 0; i < W * TOP; i++) {
    vals.length = 0;
    for (const l of lined) vals.push(0.299 * l[i * 3] + 0.587 * l[i * 3 + 1] + 0.114 * l[i * 3 + 2]);
    vals.sort((a, b) => a - b);
    grey[i] = vals[Math.floor(vals.length / 2)];
  }
  // The portrait's centre column: the lightest stretch of the window's bottom row, near the left.
  let seed = r.left + 1;
  for (let x = r.left; x < r.left + 60; x++) if (grey[r.bottom * W + x] > grey[r.bottom * W + seed]) seed = x;
  const ring = grey[r.bottom * W + seed];
  const art = grey[(r.bottom - 25) * W + r.left + 50];
  const threshold = (ring + art) / 2;
  if (ring - art < 30) return;
  const cut = new Uint8Array(W * TOP);
  const stack = [r.bottom * W + seed];
  cut[stack[0]] = 1;
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % W;
    const y = Math.floor(i / W);
    for (const [nx, ny] of [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
    ]) {
      if (nx < r.left || nx > r.left + 70 || ny < r.bottom - 40 || ny > r.bottom) continue;
      const j = ny * W + nx;
      if (cut[j] || grey[j] < threshold) continue;
      cut[j] = 1;
      stack.push(j);
    }
  }
  // Each column from the arc down, past the window (where cards' own windows may reach).
  for (let x = Math.max(0, r.left - 1); x <= r.left + 71; x++) {
    let from = -1;
    for (let y = r.bottom - 40; y <= r.bottom && from < 0; y++) if (cut[y * W + x]) from = y;
    if (from >= 0) for (let y = from; y <= Math.min(TOP - 1, r.bottom + 12); y++) r.art[y * W + x] = 0;
  }
}

/**
 * Sword & Shield evolved cards: the portrait of the earlier stage sits in a rounded box at the
 * artwork's top-left, beside the "Evolves from" bar. The Pokémon in the box differ from card to
 * card, so its lower part varies like artwork, and the bar's lower edge picks up the bar's own
 * texture. Both are cut out along their printed lines, found on the lined-up cards' median
 * edges (lines print on every card; artwork averages out).
 */
function cutBoxPortrait(r: Artwork, placed: Placed[], key: string) {
  const ax = (r.left + r.right) / 2;
  const ay = (r.top + r.bottom) / 2;
  const g = medianEdges(placed.map((p) => lineUp(p.px, p.fit, ax, ay)));
  const e = (x: number, y: number) => g[y * W + x];
  // The box's right edge: the strongest vertical line a little right of the window's left edge.
  const rows = [r.top + 6, r.top + 18];
  const colStrength = (x: number) => {
    let s = 0;
    for (let y = rows[0]; y <= rows[1]; y++) s += e(x, y);
    return s / (rows[1] - rows[0] + 1);
  };
  let boxRight = r.left + 10;
  for (let x = r.left + 10; x <= r.left + 40; x++) if (colStrength(x) > colStrength(boxRight)) boxRight = x;
  // The bar's lower edge: the strongest horizontal line right of the box, near the window's top.
  const rowStrength = (y: number) => {
    let s = 0;
    for (let x = boxRight + 8; x <= r.right - 8; x++) s += e(x, y);
    return s / (r.right - boxRight - 15);
  };
  // A printed line: the strongest row of a band, followed down to the last row of its edge
  // (a line is a pixel or two wide, with an edge on each side). Below it the artwork starts.
  const lastRow = (strength: (y: number) => number, from: number, to: number) => {
    let peak = from;
    for (let y = from; y <= to; y++) if (strength(y) > strength(peak)) peak = y;
    let y = peak;
    while (y < peak + 5 && strength(y + 1) > strength(peak) * 0.3) y++;
    return y < peak + 5 ? { peak, last: y } : null;
  };
  // The bar's lower line, below the "Evolves from" text.
  const bar = lastRow(rowStrength, r.top + 4, r.top + 12);
  const boxStrength = (y: number) => {
    let s = 0;
    for (let x = r.left + 2; x <= boxRight - 12; x++) s += e(x, y);
    return s / (boxRight - 13 - r.left);
  };
  const box = bar && lastRow(boxStrength, bar.last + 6, bar.last + 22);
  if (!bar || !box) {
    console.log(`  ${key}: portrait box not found (box right ${boxRight}), left as is`);
    return;
  }
  const barEdge = bar.last;
  const boxEdge = box.last;
  const strong = Math.max(
    ...Array.from({ length: boxRight - r.left - 13 }, (_, k) => e(r.left + 2 + k, box.peak)),
  );
  let removed = 0;
  const clear = (x: number, y: number) => {
    if (!r.art[y * W + x]) return;
    r.art[y * W + x] = 0;
    removed++;
  };
  // Each column under the box down to its own lowest printed line: the bottom edge, or along
  // the rounded corner and the right edge.
  for (let x = Math.max(0, r.left - 4); x <= boxRight + 1; x++) {
    let bottom = barEdge - 1;
    for (let y = barEdge; y <= box.peak + 4; y++) if (e(x, y) > strong * 0.3) bottom = y - 1;
    for (let y = 0; y <= bottom; y++) clear(x, y);
  }
  // Right of the box, each column down to its own lowest printed line above the artwork: the
  // bar's lower edge where the bar runs, the artwork's top border past its slanted end (where
  // the artwork reaches up beside the bar).
  let barStrong = 0;
  for (let x = boxRight + 8; x <= r.right - 8; x++) barStrong = Math.max(barStrong, e(x, bar.peak));
  const bottoms = Array.from({ length: W }, (_, x) => {
    let bottom = -1;
    for (let y = Math.max(0, r.top - 8); y <= barEdge; y++) if (e(x, y) > barStrong * 0.3) bottom = y - 1;
    return bottom;
  });
  // A printed line runs straight or slants evenly: the median of each column's neighbours keeps
  // it so, where single columns catch the artwork's own edges by the line.
  for (let x = boxRight + 2; x < W; x++) {
    const near = bottoms.slice(Math.max(boxRight + 2, x - 8), Math.min(W, x + 9)).sort((a, b) => a - b);
    const bottom = near[Math.floor(near.length / 2)];
    for (let y = 0; y <= bottom; y++) clear(x, y);
  }
  if (process.env.DEBUG)
    console.log(
      `  ${key}: box right ${boxRight}, bar edge ${barEdge}, box edge ${boxEdge}, ${removed} px cut`,
    );
}

type Outcome = {
  placed: Placed[];
  result: Artwork;
  excluded: Set<string>;
  /** Pooled groups: each card's own window, which the mask is clipped to. */
  windows: Map<string, [number, number, number, number]> | null;
};

/**
 * One layout group: a first mask from the cards as they are, every card lined up with it, the
 * mask again from the lined-up cards, and the final placements. Cards that never line up (or, in
 * the Team Plasma sets, are printed in the Plasma frame) are left out.
 */
async function buildGroup(
  key: string,
  pool: Card[],
  basic: Uint8Array | undefined,
  plasmaCheck: boolean,
): Promise<Outcome | null> {
  const loaded = (await inBatches(pool, async (card) => ({ card, px: await image(card), fit: SAME }))).filter(
    (l): l is { card: Card; px: Buffer; fit: Fit } => !!l.px,
  );
  // Type by type where a group has the cards for it; otherwise all together (mixed).
  const grouping = (pxs: Buffer[], of: Card[]) => {
    const byType = typeGroups(pxs, of);
    if (byType.length >= 2) return byType;
    return pxs.length >= 5 ? [pxs.slice(0, 40)] : [];
  };
  let groups = grouping(
    loaded.map((l) => l.px),
    loaded.map((l) => l.card),
  );
  if (!groups.length) return null;
  const pooled = groups.length === 1 || new Set(pool.map((c) => c.set_id)).size > 1;
  let result = artwork(groups);
  if (!result) {
    console.log(`${key}: scans don't line up, skipped`);
    return null;
  }
  let placed = placeAll(loaded, result, true);
  const ax = (result.left + result.right) / 2;
  const ay = (result.top + result.bottom) / 2;
  const good = placed.filter((p) => p.unlike < 25);
  groups = grouping(
    good.map((p) => lineUp(p.px, p.fit, ax, ay)),
    good.map((p) => p.card),
  );
  const again = groups.length ? artwork(groups) : null;
  if (again) {
    // Placements stay relative to the same centre, so keep the first window.
    result = { ...again, left: result.left, right: result.right, top: result.top, bottom: result.bottom };
    placed = placeAll(placed, result, false);
  }
  // Sets have fewer evolved cards; below the portrait and banners (the top 45% of the artwork)
  // their artwork is the Basic cards' too, so fill in from there.
  if (basic) {
    const from = (result.top + Math.round((result.bottom - result.top) * 0.45)) * W;
    for (let i = from; i < result.art.length; i++) if (basic[i]) result.art[i] = 1;
  }
  const outlier = (values: number[], floor: number) => {
    const v = [...values].sort((a, b) => a - b);
    const med = v[Math.floor(v.length / 2)];
    const mad = v.map((x) => Math.abs(x - med)).sort((a, b) => a - b)[Math.floor(v.length / 2)];
    return Math.max(floor, med + 4 * mad);
  };
  // Holo scans often differ in colour and texture from the rest of a set but line up all the
  // same, so colour alone doesn't count; only scans that never line up are left out.
  const edgeLimit = outlier(
    placed.map((p) => p.unlike),
    45,
  );
  const excluded = new Set(placed.filter((p) => p.unlike > edgeLimit).map((p) => p.card.id));
  if (plasmaCheck) {
    const odd = colourOdd(placed, frameBand(result), ax, ay);
    const colourLimit = outlier(
      odd.filter((v): v is number => v !== null),
      25,
    );
    placed.forEach((p, n) => {
      const colour = odd[n];
      if (colour !== null && colour > colourLimit) excluded.add(p.card.id);
    });
  }
  // Small or mixed groups, and groups pooled from several sets' scans: the window filled but for
  // solid shapes, and each card fine-tuned to its own border. Large single-set groups line up
  // to the pixel already, so their masks and placements stay as found.
  // Layouts with nothing printed over the artwork: every hole is artwork that happened to look
  // alike across cards (☆ cards share hills and skies).
  if (CLEAR.has(key)) fillThin(result, 1000);
  else if (PORTRAIT_BELOW.has(key)) {
    fillThin(result);
    cutPortrait(
      result,
      placed.filter((p) => !excluded.has(p.card.id)),
    );
  } else if (pooled) fillThin(result);
  else fillSpecks(result);
  if (/^swsh[\d.]+-evolved$/.test(key))
    cutBoxPortrait(
      result,
      placed.filter((p) => !excluded.has(p.card.id)),
      key,
    );
  const snapped = pooled
    ? snapToEdges(
        placed.filter((p) => !excluded.has(p.card.id)),
        result,
      )
    : 0;
  if (snapped) console.log(`  ${key}: ${snapped} cards snapped to their own edges`);
  // Pooled groups: each card clipped to its own window, the mask carried past the group's.
  // Borders are often a strip with a line on each side (gold, silver); on the group's median
  // card (where artwork averages out) the innermost strong line near each side is the
  // artwork's edge, and each card looks for its own line there. Only where nothing is printed
  // over the artwork: a banner's edge would pass for a border line.
  const bias = CLEAR.has(key)
    ? innerBorderBias(
        placed.filter((p) => !excluded.has(p.card.id)),
        result,
      )
    : undefined;
  const windows = pooled
    ? new Map(
        placed
          .filter((p) => !excluded.has(p.card.id))
          .map((p) => [p.card.id, cardWindow(p.px, p.fit, result, bias)] as const),
      )
    : null;
  if (pooled) extendPastWindow(result);
  if (process.env.DEBUG)
    for (const p of placed)
      console.log(
        `  ${p.card.id} ${p.unlike.toFixed(1)} ${p.fit.dx},${p.fit.dy} ×${p.fit.sx.toFixed(3)},${p.fit.sy.toFixed(3)}`,
      );
  return { placed, result, excluded, windows };
}

/** Which cards follow a group's mask, and those placed apart from it. */
type GroupResult = { members: string[]; place: Record<string, number[]> };

/**
 * EX-era Pokémon-ex without a stage in the catalog: Basic or evolved, told apart by whether the
 * scan shows the portrait of the earlier stage. Calibrated on the cards whose stage is known:
 * where their median images differ most (the portrait), each unknown card is compared with
 * both, in grey levels, and joins the closer.
 */
/** EX-era ex cards whose scan the portrait check misjudges, checked by eye (Registeel ex's crystal scan). */
const EX_STAGE_CHECKED: Record<string, "basic" | "evolved"> = { "ex5-99": "basic" };

async function stageFromPortrait(known: { basic: Card[]; evolved: Card[] }, unknown: Card[]) {
  const grey = async (c: Card) => {
    const px = await image(c);
    if (!px) return null;
    const g = new Float32Array(W * TOP);
    for (let i = 0; i < W * TOP; i++)
      g[i] = 0.299 * px[i * 3] + 0.587 * px[i * 3 + 1] + 0.114 * px[i * 3 + 2];
    return g;
  };
  const load = async (list: Card[]) =>
    (await inBatches(list, grey)).filter((g) => g !== null) as Float32Array[];
  const median = (gs: Float32Array[]) => {
    const out = new Float32Array(W * TOP);
    const vals = new Array<number>(gs.length);
    for (let i = 0; i < out.length; i++) {
      for (let n = 0; n < gs.length; n++) vals[n] = gs[n][i];
      vals.sort((a, b) => a - b);
      out[i] = vals[Math.floor(vals.length / 2)];
    }
    return out;
  };
  const basic = median(await load(known.basic));
  const evolved = median(await load(known.evolved));
  // The portrait and the stage label beside it (STAGE 1 / BASIC), below the artwork's lower
  // left; compared by correlation, so the frame's colour (the card's type) doesn't count.
  const region: number[] = [];
  for (let y = 165; y < 230; y++) for (let x = 0; x < 120; x++) region.push(y * W + x);
  const corr = (g: Float32Array, m: Float32Array) => {
    let sa = 0,
      sb = 0,
      saa = 0,
      sbb = 0,
      sab = 0;
    for (const i of region) {
      sa += g[i];
      sb += m[i];
      saa += g[i] * g[i];
      sbb += m[i] * m[i];
      sab += g[i] * m[i];
    }
    const n = region.length;
    const cov = sab - (sa * sb) / n;
    return cov / Math.sqrt((saa - (sa * sa) / n) * (sbb - (sb * sb) / n));
  };
  const judge = (g: Float32Array) => (corr(g, evolved) > corr(g, basic) ? "evolved" : "basic");
  // How often it is right on the cards whose stage is known.
  let right = 0;
  let total = 0;
  for (const [list, truth] of [
    [known.basic, "basic"],
    [known.evolved, "evolved"],
  ] as const)
    for (const c of list) {
      const g = await grey(c);
      if (!g) continue;
      total++;
      if (judge(g) === truth) right++;
      else if (process.env.DEBUG)
        console.log(`    wrong: ${c.id} (${truth}) margin ${(corr(g, evolved) - corr(g, basic)).toFixed(3)}`);
    }
  console.log(`  Stage from portrait: right on ${right} of ${total} cards with a known stage`);
  const decide = new Map<string, "basic" | "evolved">();
  for (const c of unknown) {
    const g = await grey(c);
    if (g) decide.set(c.id, judge(g));
    if (g && process.env.DEBUG)
      console.log(`    unknown ${c.id} margin ${(corr(g, evolved) - corr(g, basic)).toFixed(3)}`);
  }
  return decide;
}

async function main() {
  await mkdir(IMG, { recursive: true });
  await mkdir(OUT, { recursive: true });
  await mkdir(CHECK, { recursive: true });
  await mkdir(CACHE, { recursive: true });
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
  const only = arg("groups")?.split(",");
  const cards: Card[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("cards")
      .select("id, set_id, name_en, stage, suffix, rarity_code, types, card_images!inner(base_url)")
      .eq("category", "pokemon")
      .eq("has_image", true)
      .order("id")
      .range(from, from + 999);
    if (error) throw error;
    for (const c of data as unknown as {
      id: string;
      set_id: string;
      name_en: string;
      stage: string | null;
      suffix: string | null;
      rarity_code: string | null;
      types: string[] | null;
      card_images: { base_url: string }[];
    }[])
      cards.push({
        id: c.id,
        set_id: c.set_id,
        name: c.name_en,
        stage: c.stage,
        suffix: c.suffix,
        rarity: c.rarity_code,
        types: c.types,
        base_url: c.card_images[0].base_url,
      });
    if (data.length < 1000) break;
  }

  const groups = new Map<string, Card[]>();
  for (const c of cards) {
    const key = layoutOf(c);
    if (key) groups.set(key, [...(groups.get(key) ?? []), c]);
  }
  // EX-era Pokémon-ex: the catalog gives many no stage, and some evolved ones "Basic" (Ampharos,
  // Dragonite, Kingdra ex…). Stage 1 and 2 are trusted; the rest are judged by the scan.
  const unknown = [...(groups.get("exera-ex-unknown") ?? []), ...(groups.get("exera-ex-basic") ?? [])];
  if (unknown.length) {
    const calibration = {
      basic: groups.get("exera-ex-basic") ?? [],
      evolved: groups.get("exera-ex-evolved") ?? [],
    };
    const decided = await stageFromPortrait(calibration, unknown);
    groups.delete("exera-ex-unknown");
    groups.set("exera-ex-basic", []);
    for (const c of unknown) {
      const kind = EX_STAGE_CHECKED[c.id] ?? decided.get(c.id);
      if (kind) groups.set(`exera-ex-${kind}`, [...(groups.get(`exera-ex-${kind}`) ?? []), c]);
    }
    const evolvedIds = unknown.filter((c) => (EX_STAGE_CHECKED[c.id] ?? decided.get(c.id)) === "evolved");
    console.log(`  EX-era ex judged by the scan: ${evolvedIds.length} of ${unknown.length} evolved`);
  }
  // A partial run (--groups=sv06-basic,lvx,…) keeps every other group's result as it was.
  const saved: Record<string, GroupResult> = only
    ? JSON.parse(await readFile(path.join(CACHE, "groups.json"), "utf8").catch(() => "{}"))
    : {};
  const results: Record<string, GroupResult> = Object.fromEntries(
    Object.entries(saved).filter(
      ([key]) => !only?.includes(key) && (groups.has(key) || key.startsWith("plasma-")),
    ),
  );
  const plasma: Card[] = [];

  const run = async (key: string, pool: Card[], plasmaCheck: boolean) => {
    if (DEFERRED.has(key)) {
      delete results[key];
      return;
    }
    decoded.clear();
    edgesOf.clear();
    const basicKey = key.endsWith("-evolved") ? key.replace(/-evolved$/, "-basic") : null;
    const basic = basicKey
      ? await readFile(path.join(CACHE, `${basicKey}.art`)).then(
          (b) => new Uint8Array(b),
          () => undefined,
        )
      : undefined;
    const outcome = await buildGroup(key, pool, basic, plasmaCheck);
    if (!outcome) {
      delete results[key];
      return;
    }
    const { placed, result, excluded, windows } = outcome;
    const ax = (result.left + result.right) / 2;
    const ay = (result.top + result.bottom) / 2;
    const place: Record<string, number[]> = {};
    const members: string[] = [];
    for (const p of placed) {
      if (excluded.has(p.card.id)) {
        if (plasmaCheck) plasma.push(p.card);
        continue;
      }
      members.push(p.card.id);
      const own = windows?.get(p.card.id);
      if (own) {
        place[p.card.id] = [...placement(p.fit, ax, ay), ...windowPlacement(own)];
        continue;
      }
      const { dx, dy, sx, sy } = p.fit;
      if (Math.abs(dx) < 0.25 && Math.abs(dy) < 0.25 && Math.abs(sx - 1) < 0.002 && Math.abs(sy - 1) < 0.002)
        continue;
      place[p.card.id] = placement(p.fit, ax, ay);
    }
    await writeMask(result.art, path.join(OUT, `${key}.png`));
    await writeFile(path.join(CACHE, `${key}.art`), result.art);
    results[key] = { members, place };
    if (args.includes("--check")) {
      const sample = [...placed].sort((a, b) => b.unlike - a.unlike);
      for (const [n, p] of [sample[0], sample[Math.floor(sample.length / 2)]].entries())
        await writeCheck(
          result.art,
          p,
          ax,
          ay,
          path.join(CHECK, `${key}-${n ? "typical" : "worst"}-${p.card.id}.png`),
        );
    }
    console.log(
      `${key}: ${placed.length} cards, ${Object.keys(place).length} placed apart, ${placed.length - members.length} left out`,
    );
  };

  // Basic before evolved (evolved borrows the Basic artwork below the portrait).
  const keys = [...groups.keys()].sort((a, b) =>
    a.replace(/-evolved$/, "-~").localeCompare(b.replace(/-evolved$/, "-~")),
  );
  for (const key of keys) {
    const pool = groups.get(key)!;
    const plasmaSet = PLASMA_SETS.test(pool[0].set_id) && !key.startsWith("sp-");
    if (only && !only.includes(key) && !(plasmaSet && only.includes("plasma"))) continue;
    await run(key, pool, plasmaSet);
  }
  // Team Plasma cards, left out of their sets above, pooled as a layout of their own.
  if (!only || only.includes("plasma"))
    for (const kind of ["basic", "evolved"]) {
      const pool = plasma.filter(
        (c) => (artMaskKind({ stage: c.stage, suffix: c.suffix, rarity: c.rarity }) ?? "basic") === kind,
      );
      if (pool.length) await run(`plasma-${kind}`, pool, false);
    }
  await writeFile(path.join(CACHE, "groups.json"), JSON.stringify(results));
  await writeManifest(results, cards);
}

/**
 * Per set, public/holo-masks/<set>.json: for each of its cards with an exact mask, which mask
 * (its set's own, or a special layout's) and, when the scan sits apart, where it sits; fetched
 * by the page only when a holo turns on. And src/lib/holo/mask-sets.json: sets that have any.
 */
async function writeManifest(results: Record<string, GroupResult>, cards: Card[]) {
  const setOf = new Map(cards.map((c) => [c.id, c.set_id]));
  const bySet = new Map<string, Record<string, string | (string | number)[]>>();
  for (const [key, { members, place }] of Object.entries(results))
    for (const id of members) {
      const setId = setOf.get(id);
      if (!setId) continue;
      const entry = bySet.get(setId) ?? {};
      entry[id] = place[id] ? [key, ...place[id]] : key;
      bySet.set(setId, entry);
    }
  for (const [setId, entry] of bySet)
    await writeFile(
      path.join(OUT, `${setId}.json`),
      JSON.stringify(Object.fromEntries(Object.entries(entry).sort(([a], [b]) => a.localeCompare(b)))),
    );
  await writeFile(
    MANIFEST,
    `${JSON.stringify({ identity: placement(SAME, 0, 0), sets: [...bySet.keys()].sort() }, null, 1)}\n`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
