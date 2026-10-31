/**
 * Tags card artwork with Claude Haiku 5.5 through the Message Batches API (50% cheaper, runs
 * asynchronously, usually within an hour). Needs ANTHROPIC_API_KEY in .env.local.
 *
 *   npm run tags:ai -- submit --limit=20       try a small sample first
 *   npm run tags:ai -- submit                  every card with an image not yet processed
 *   npm run tags:ai -- status                  progress of the submitted batches
 *   npm run tags:ai -- collect                 write finished results to data/tags/
 *
 * Images are downloaded here (politely, cached in .cache/ai-tag/images) and sent inline: when the
 * API fetched thousands of TCGdex URLs itself, most downloads timed out. Inline images make each
 * batch larger, so cards are split into batches of BATCH_SIZE. The answer is constrained to a JSON
 * schema with our tag list. "high" tags are approved on import, "medium" ones wait at
 * /admin/review (scripts/tagging/import-tags.ts). Cards with tags, and cards Claude already
 * answered (even with no tags), are skipped, so re-running only covers new or failed cards.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";

const MODEL = "claude-haiku-5-5";
const STATE_DIR = path.join(process.cwd(), ".cache", "ai-tag");
const STATE_FILE = path.join(STATE_DIR, "batches.json");
const PROCESSED_FILE = path.join(STATE_DIR, "processed.json");
const IMAGE_DIR = path.join(STATE_DIR, "images");
/** About 20 KB per base64 image: 3,000 requests stay well under the 256 MB batch limit. */
const BATCH_SIZE = 3000;

// Batch prices for Claude Haiku 5.5 (standard $0.10 / $0.50 per million tokens, Batches API −50%),
// as of 2026-10. Only used for the cost line in `collect`; check the console for the real bill.
const PRICE_PER_MTOK = { input: 0.05, output: 0.25 };

const TAGS: Record<string, string> = {
  rain: "it is raining, or rain/puddles are clearly visible",
  ocean: "the sea or open water is a main part of the scene",
  underwater: "the scene is under water",
  beach: "a beach, shore or sand by the water",
  sunset: "sunset or sunrise light, an orange/pink evening sky",
  night: "a night scene, dark sky, moon",
  stars: "stars or a starry sky are visible",
  sky: "the sky, clouds or flight are a main part of the scene",
  forest: "a forest, jungle or many trees",
  flowers: "flowers or blossoms are clearly visible",
  autumn: "autumn: falling or orange/red leaves",
  winter: "snow or ice",
  mountains: "mountains, cliffs or rocky peaks",
  city: "streets, buildings or a town",
  cozy: "a warm, calm indoor or homely scene (a bedroom, a café, a nap)",
  food: "food or drink is clearly visible",
  "multiple-pokemon": "more than one Pokémon is shown",
};

const SYSTEM = `You tag the artwork of Pokémon trading cards for a gallery website, so collectors can browse themes such as "rainy days" or "under the stars".

Look only at the illustration, not at the card text, frame or game symbols. Choose tags from this list only:
${Object.entries(TAGS)
  .map(([tag, meaning]) => `- ${tag}: ${meaning}`)
  .join("\n")}

Rules:
- Tag only what is clearly visible in the illustration. Most cards get 0 to 3 tags; an empty list is fine for plain or abstract backgrounds.
- confidence "high": anyone looking at the art would agree. "medium": present but small, partial or open to interpretation.
- Do not guess from the Pokémon's type or name (a Water-type Pokémon is not "ocean" unless water is shown).`;

const SCHEMA = {
  type: "object",
  properties: {
    tags: {
      type: "array",
      items: {
        type: "object",
        properties: {
          tag: { type: "string", enum: Object.keys(TAGS) },
          confidence: { type: "string", enum: ["high", "medium"] },
        },
        required: ["tag", "confidence"],
        additionalProperties: false,
      },
    },
  },
  required: ["tags"],
  additionalProperties: false,
};

type Batch = { batchId: string; createdAt: string; cards: Record<string, string>; collected?: boolean };

const args = process.argv.slice(2);
const command = args[0];
const arg = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

function supabase() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch {
    return fallback;
  }
}

const readBatches = () => readJson<Batch[]>(STATE_FILE, []);
const writeBatches = (batches: Batch[]) => writeFile(STATE_FILE, JSON.stringify(batches));

async function mapPool<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) await fn(items[next++]);
    }),
  );
}

/** Cards with an image that have no tags and no earlier answer from Claude, newest sets first. */
async function cardsToTag(limit?: number): Promise<{ id: string; imageUrl: string }[]> {
  const db = supabase();
  const skip = new Set(await readJson<string[]>(PROCESSED_FILE, []));
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("card_tags")
      .select("card_id")
      .range(from, from + 999);
    if (error) throw error;
    for (const row of data) skip.add(row.card_id);
    if (data.length < 1000) break;
  }
  const cards: { id: string; imageUrl: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("cards")
      .select("id, card_images!inner(base_url), sets!inner(release_date)")
      .eq("has_image", true)
      .order("release_date", { referencedTable: "sets", ascending: false })
      .order("id")
      .range(from, from + 999);
    if (error) throw error;
    for (const card of data as unknown as { id: string; card_images: { base_url: string }[] }[]) {
      if (!skip.has(card.id))
        cards.push({ id: card.id, imageUrl: `${card.card_images[0].base_url}/low.webp` });
    }
    if (data.length < 1000) break;
  }
  return limit ? cards.slice(0, limit) : cards;
}

/** The card's gallery image as base64, from the local cache or TCGdex (null when unavailable). */
async function imageData(card: { id: string; imageUrl: string }): Promise<string | null> {
  const file = path.join(IMAGE_DIR, `${card.id}.webp`);
  try {
    return (await readFile(file)).toString("base64");
  } catch {
    // not cached yet
  }
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(card.imageUrl, {
        headers: { "User-Agent": "pokebok-tagging (non-commercial fan site)" },
      });
      if (res.status === 404) return null;
      if (res.ok) {
        const bytes = Buffer.from(await res.arrayBuffer());
        await writeFile(file, bytes);
        return bytes.toString("base64");
      }
    } catch {
      // network hiccup: retry
    }
    await new Promise((r) => setTimeout(r, 1500 * attempt));
  }
  return null;
}

function request(customId: string, data: string): Anthropic.Messages.BatchCreateParams.Request {
  return {
    custom_id: customId,
    params: {
      model: MODEL,
      max_tokens: 256,
      // A simple visual classification: no reasoning needed, so thinking off and low effort.
      thinking: { type: "disabled" },
      system: SYSTEM,
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: "image/webp", data } },
            { type: "text", text: "Tag this card's artwork." },
          ],
        },
      ],
    },
  };
}

async function submit() {
  await mkdir(IMAGE_DIR, { recursive: true });
  const limit = arg("limit") ? Number(arg("limit")) : undefined;
  const cards = await cardsToTag(limit);
  if (cards.length === 0) return console.log("Every card with an image has been processed.");

  const client = new Anthropic();
  const batches = await readBatches();
  const missingImages: string[] = [];
  for (let start = 0; start < cards.length; start += BATCH_SIZE) {
    const chunk = cards.slice(start, start + BATCH_SIZE);
    const images = new Map<string, string>();
    let done = 0;
    await mapPool(chunk, 6, async (card) => {
      const data = await imageData(card);
      if (data) images.set(card.id, data);
      else missingImages.push(card.id);
      if (++done % 500 === 0) console.log(`  images ${start + done}/${cards.length}`);
    });

    // custom_id allows only letters, digits, _ and -; card ids contain dots, so map by index.
    const ids: Record<string, string> = {};
    const requests = chunk
      .filter((card) => images.has(card.id))
      .map((card, i) => {
        const customId = `card-${i}`;
        ids[customId] = card.id;
        return request(customId, images.get(card.id)!);
      });
    if (requests.length === 0) continue;
    const batch = await client.messages.batches.create({ requests });
    batches.push({ batchId: batch.id, createdAt: new Date().toISOString(), cards: ids });
    await writeBatches(batches);
    console.log(`Submitted ${requests.length} cards as batch ${batch.id}.`);
  }
  if (missingImages.length)
    console.log(
      `Skipped ${missingImages.length} cards whose image could not be downloaded: ${missingImages.slice(0, 10).join(", ")}`,
    );
  console.log("Check progress with: npm run tags:ai -- status");
}

async function status() {
  const batches = (await readBatches()).filter((b) => !b.collected);
  if (!batches.length) return console.log("No batches waiting. Submit with: npm run tags:ai -- submit");
  const client = new Anthropic();
  let allEnded = true;
  for (const { batchId } of batches) {
    const batch = await client.messages.batches.retrieve(batchId);
    const c = batch.request_counts;
    if (batch.processing_status !== "ended") allEnded = false;
    console.log(
      `Batch ${batchId}: ${batch.processing_status}. Done ${c.succeeded}, errored ${c.errored}, still processing ${c.processing}, expired ${c.expired}.`,
    );
  }
  if (allEnded) console.log("All batches ended. Next: npm run tags:ai -- collect");
}

async function collect() {
  const batches = await readBatches();
  const processed = new Set(await readJson<string[]>(PROCESSED_FILE, []));
  const client = new Anthropic();
  for (const state of batches.filter((b) => !b.collected)) {
    const batch = await client.messages.batches.retrieve(state.batchId);
    if (batch.processing_status !== "ended") {
      console.log(`Batch ${state.batchId} is still ${batch.processing_status}; collect it later.`);
      continue;
    }

    const rows: string[] = [];
    const failed: string[] = [];
    let tagged = 0;
    let inputTokens = 0;
    let outputTokens = 0;
    for await (const result of await client.messages.batches.results(state.batchId)) {
      const cardId = state.cards[result.custom_id];
      if (result.result.type !== "succeeded") {
        failed.push(`${cardId} (${result.result.type})`);
        continue;
      }
      const message = result.result.message;
      inputTokens += message.usage.input_tokens;
      outputTokens += message.usage.output_tokens;
      if (message.stop_reason === "refusal" || message.stop_reason === "max_tokens") {
        failed.push(`${cardId} (${message.stop_reason})`);
        continue;
      }
      const text = message.content.find((b) => b.type === "text");
      let parsed: { tags: { tag: string; confidence: string }[] };
      try {
        parsed = JSON.parse(text?.type === "text" ? text.text : "");
      } catch {
        failed.push(`${cardId} (unreadable answer)`);
        continue;
      }
      processed.add(cardId);
      const tags = [...new Map(parsed.tags.filter((t) => t.tag in TAGS).map((t) => [t.tag, t])).values()];
      if (tags.length) tagged++;
      for (const t of tags) rows.push(`${cardId}\t${t.tag}\t${t.confidence === "high" ? "high" : "medium"}`);
    }

    const file = path.join(
      "data",
      "tags",
      `ai-haiku-${state.createdAt.slice(0, 10)}-${state.batchId.slice(-6)}.tsv`,
    );
    await writeFile(
      file,
      `# Claude Haiku 5.5 tags (${MODEL}, batch ${state.batchId}). card_id, tag, confidence.\n${rows.join("\n")}\n`,
    );
    state.collected = true;
    await writeBatches(batches);
    await writeFile(PROCESSED_FILE, JSON.stringify([...processed]));

    const cost = (inputTokens * PRICE_PER_MTOK.input + outputTokens * PRICE_PER_MTOK.output) / 1e6;
    console.log(
      `Batch ${state.batchId}: ${Object.keys(state.cards).length} cards, ${tagged} tagged, ${rows.length} tags, ${failed.length} failed.`,
    );
    console.log(`  Tokens: ${inputTokens} in, ${outputTokens} out ≈ $${cost.toFixed(2)} at batch prices.`);
    if (failed.length) console.log(`  Failed (submit again to retry): ${failed.slice(0, 5).join(", ")}…`);
    console.log(`  Import with: npm run tags:import -- --file=${file} --source=ai`);
  }
}

const commands: Record<string, () => Promise<unknown>> = { submit, status, collect };
if (!commands[command]) {
  console.error("Usage: npm run tags:ai -- submit [--limit=N] | status | collect");
  process.exit(1);
}
commands[command]().catch((error) => {
  if (error instanceof Anthropic.AuthenticationError) {
    console.error("The Anthropic API key is missing or invalid (ANTHROPIC_API_KEY in .env.local).");
  } else if (error instanceof Anthropic.APIError) {
    console.error(`Anthropic API error ${error.status}: ${error.message}`);
  } else {
    console.error(error instanceof Error ? error.message : error);
  }
  process.exit(1);
});
