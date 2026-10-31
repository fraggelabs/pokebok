/**
 * Builds numbered contact sheets (12 cards per image) of artwork cards for visual tagging,
 * so a reviewer (human or AI) can tag many illustrations at a glance.
 *
 *   npm run tags:sheets                    illustration rarities (IR, SAR)
 *   npm run tags:sheets -- --rarity=ultra-rare,double-rare
 *   npm run tags:sheets -- --sets=sv08,sv03.5   only these sets
 *
 * Output: .cache/sheets/sheet-NN.png and .cache/sheets/index.json (sheet → numbered card ids).
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const COLS = 4;
const ROWS = 3;
const CARD_W = 245;
const CARD_H = 337;
const GAP = 12;
const LABEL = 28;

const args = process.argv.slice(2);
const rarities = (
  args.find((a) => a.startsWith("--rarity="))?.slice("--rarity=".length) ??
  "illustration-rare,special-illustration-rare"
).split(",");
const sets = args
  .find((a) => a.startsWith("--sets="))
  ?.slice("--sets=".length)
  .split(",");

const OUT = path.join(process.cwd(), ".cache", "sheets");
const IMAGES = path.join(process.cwd(), ".cache", "images");

async function image(baseUrl: string, id: string): Promise<Buffer> {
  const file = path.join(IMAGES, `${id}-low.png`);
  try {
    return await readFile(file);
  } catch {
    // The site's gallery format; some cards lack low.png on TCGdex.
    const res = await fetch(`${baseUrl}/low.webp`);
    if (!res.ok) throw new Error(`Image ${id}: HTTP ${res.status}`);
    const buffer = await sharp(Buffer.from(await res.arrayBuffer()))
      .resize(CARD_W, CARD_H)
      .png()
      .toBuffer();
    await writeFile(file, buffer);
    return buffer;
  }
}

async function main() {
  await mkdir(OUT, { recursive: true });
  await mkdir(IMAGES, { recursive: true });
  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
  let query = db
    .from("cards")
    .select("id, name_en, card_images!inner(base_url)")
    .in("rarity_code", rarities)
    .order("set_id")
    .order("sort_number");
  if (sets) query = query.in("set_id", sets);
  const { data, error } = await query;
  if (error) throw error;
  const cards = data.map((c) => ({ id: c.id, name: c.name_en, baseUrl: c.card_images[0].base_url }));
  console.log(`${cards.length} cards`);

  const perSheet = COLS * ROWS;
  const index: Record<string, string[]> = {};
  for (let s = 0; s * perSheet < cards.length; s++) {
    const batch = cards.slice(s * perSheet, (s + 1) * perSheet);
    const width = COLS * CARD_W + (COLS + 1) * GAP;
    const height = ROWS * (CARD_H + LABEL) + (ROWS + 1) * GAP;
    const composites = await Promise.all(
      batch.map(async (card, i) => {
        const x = GAP + (i % COLS) * (CARD_W + GAP);
        const y = GAP + Math.floor(i / COLS) * (CARD_H + LABEL + GAP);
        const label = Buffer.from(
          `<svg width="${CARD_W}" height="${LABEL}"><text x="4" y="21" font-family="Arial" font-size="20" font-weight="bold" fill="#000">${i + 1}</text></svg>`,
        );
        return [
          { input: await image(card.baseUrl, card.id), left: x, top: y + LABEL },
          { input: label, left: x, top: y },
        ];
      }),
    );
    const name = `sheet-${String(s + 1).padStart(2, "0")}`;
    await sharp({ create: { width, height, channels: 3, background: "#ffffff" } })
      .composite(composites.flat())
      .png()
      .toFile(path.join(OUT, `${name}.png`));
    index[name] = batch.map((c) => c.id);
  }
  await writeFile(path.join(OUT, "index.json"), JSON.stringify(index, null, 2));
  console.log(`${Object.keys(index).length} sheets in ${path.relative(process.cwd(), OUT)}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
