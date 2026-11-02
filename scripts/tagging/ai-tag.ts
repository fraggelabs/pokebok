/**
 * Tags card artwork with Claude Haiku 5.5 through the Message Batches API (50% cheaper, runs
 * asynchronously, usually within an hour). Needs ANTHROPIC_API_KEY in .env.local.
 *
 *   npm run tags:ai -- submit --limit=20       try a small sample first
 *   npm run tags:ai -- submit                  every card with an image not yet processed
 *   npm run tags:ai -- status                  progress of the submitted batches
 *   npm run tags:ai -- collect                 write finished results to data/tags/
 *
 * Trying another model on a sample, to compare with Haiku's tags before paying for a full run:
 *
 *   npm run tags:ai -- test --model=sonnet --sample=200 --dry-run   estimate the cost only (free)
 *   npm run tags:ai -- test --model=sonnet --sample=200             submit (stops above --max-cost)
 *   npm run tags:ai -- collect                                      as above, then:
 *   npm run tags:ai -- compare                                      side-by-side page in .cache/ai-tag/
 *
 * Test results are never imported and do not mark cards as processed.
 *
 * Re-tagging every card with another model, replacing Haiku's tags card by card:
 *
 *   npm run tags:ai -- submit --model=sonnet --dry-run           estimate the cost only (free)
 *   npm run tags:ai -- submit --model=sonnet --max-cost=30       submit (stops above --max-cost, default $5)
 *   npm run tags:ai -- collect, then the import it prints (with --replace)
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

// Batch prices (Batches API −50%) per million tokens, as of 2026-11. Only used for the cost
// estimates and the cost line in `collect`; check the console for the real bill.
const MODELS = {
  haiku: { id: "claude-haiku-5-5", label: "Claude Haiku 5.5", price: { input: 0.05, output: 0.25 } },
  sonnet: { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5", price: { input: 1, output: 5 } },
  opus: { id: "claude-opus-5-5", label: "Claude Opus 5.5", price: { input: 2, output: 10 } },
} as const;
type ModelName = keyof typeof MODELS;
const MODEL: ModelName = "haiku";
const STATE_DIR = path.join(process.cwd(), ".cache", "ai-tag");
const STATE_FILE = path.join(STATE_DIR, "batches.json");
const PROCESSED_FILE = path.join(STATE_DIR, "processed.json");
const IMAGE_DIR = path.join(STATE_DIR, "images");
/** About 20 KB per base64 image: 3,000 requests stay well under the 256 MB batch limit. */
const BATCH_SIZE = 3000;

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

type Batch = {
  batchId: string;
  createdAt: string;
  cards: Record<string, string>;
  collected?: boolean;
  /** Missing on the first Haiku batches. */
  model?: ModelName;
  /** A sample run to compare models: not imported, cards not marked as processed. */
  test?: boolean;
};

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

/** The cards a model has answered. Haiku's list keeps its original name. */
const processedFile = (model: ModelName) =>
  model === "haiku" ? PROCESSED_FILE : path.join(STATE_DIR, `processed-${model}.json`);

/**
 * Cards with an image that this model has not answered yet, newest sets first. For Haiku, cards
 * with any tags are skipped too; another model is run over every card, to replace Haiku's tags.
 */
async function cardsToTag(model: ModelName, limit?: number): Promise<{ id: string; imageUrl: string }[]> {
  const db = supabase();
  const skip = new Set(await readJson<string[]>(processedFile(model), []));
  for (let from = 0; model === "haiku"; from += 1000) {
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

function params(data: string, model: ModelName): Anthropic.Messages.MessageCreateParamsNonStreaming {
  return {
    model: MODELS[model].id,
    // Opus 5.5 always thinks (low effort keeps it short), so it needs room for that.
    max_tokens: model === "opus" ? 2048 : 256,
    // A simple visual classification: no reasoning needed, so thinking off and low effort.
    // Sonnet 5.5 refuses "disabled"; "between_tools" means no thinking when there are no tools.
    ...(model === "opus"
      ? {}
      : {
          thinking: model === "sonnet" ? { type: "between_tools" as const } : { type: "disabled" as const },
        }),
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
  };
}

function request(customId: string, data: string, model: ModelName = MODEL) {
  return {
    custom_id: customId,
    params: params(data, model),
  } satisfies Anthropic.Messages.BatchCreateParams.Request;
}

/** The chosen --model (Haiku by default). */
function modelArg(fallback: ModelName): ModelName {
  const model = (arg("model") ?? fallback) as ModelName;
  if (!(model in MODELS))
    throw new Error(`Unknown model "${model}". Choose: ${Object.keys(MODELS).join(", ")}`);
  return model;
}

/**
 * The estimated batch cost per card, from the free token-counting endpoint on a few of the images.
 * Answers are a short JSON list (Sonnet averaged 34 tokens, Opus 30 with its thinking); 80 is generous.
 */
async function costPerCard(client: Anthropic, images: string[], model: ModelName) {
  const counted = await Promise.all(
    images.slice(0, 5).map(async (data) => {
      const { max_tokens: _, ...rest } = params(data, model);
      return (await client.messages.countTokens(rest)).input_tokens;
    }),
  );
  const inputPerCard = counted.reduce((a, b) => a + b, 0) / counted.length;
  const { price } = MODELS[model];
  return { inputPerCard, perCard: (inputPerCard * price.input + 80 * price.output) / 1e6 };
}

async function submit() {
  await mkdir(IMAGE_DIR, { recursive: true });
  const model = modelArg(MODEL);
  const limit = arg("limit") ? Number(arg("limit")) : undefined;
  const maxCost = Number(arg("max-cost") ?? 5);
  const cards = await cardsToTag(model, limit);
  if (cards.length === 0) return console.log(`${MODELS[model].label} has answered every card with an image.`);

  const client = new Anthropic();
  const sample: string[] = [];
  for (const card of cards.slice(0, 5)) {
    const data = await imageData(card);
    if (data) sample.push(data);
  }
  const { perCard } = await costPerCard(client, sample, model);
  console.log(
    `${cards.length} cards with ${MODELS[model].label}: ≈ $${(perCard * cards.length).toFixed(2)} at batch prices.`,
  );
  if (args.includes("--dry-run")) return console.log("Dry run: nothing submitted.");
  if (perCard * cards.length > maxCost)
    return console.log(`Above --max-cost=${maxCost}; nothing submitted. Raise it or use --limit.`);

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
        return request(customId, images.get(card.id)!, model);
      });
    if (requests.length === 0) continue;
    const batch = await client.messages.batches.create({ requests });
    batches.push({ batchId: batch.id, createdAt: new Date().toISOString(), cards: ids, model });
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
  const client = new Anthropic();
  for (const state of batches.filter((b) => !b.collected)) {
    const model = MODELS[state.model ?? "haiku"];
    const processed = new Set(await readJson<string[]>(processedFile(state.model ?? "haiku"), []));
    const batch = await client.messages.batches.retrieve(state.batchId);
    if (batch.processing_status !== "ended") {
      console.log(`Batch ${state.batchId} is still ${batch.processing_status}; collect it later.`);
      continue;
    }

    const rows: string[] = [];
    const answers: Record<string, { tag: string; confidence: string }[]> = {};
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
      if (!state.test) processed.add(cardId);
      const tags = [...new Map(parsed.tags.filter((t) => t.tag in TAGS).map((t) => [t.tag, t])).values()];
      answers[cardId] = tags;
      if (tags.length) tagged++;
      for (const t of tags) rows.push(`${cardId}\t${t.tag}\t${t.confidence === "high" ? "high" : "medium"}`);
      // "-" marks a card answered with no tags, so an import with --replace clears its old ones.
      if (!tags.length && state.model && state.model !== "haiku") rows.push(`${cardId}\t-\t-`);
    }

    const name = runName(state);
    // Test runs stay out of data/tags/, so they cannot be imported by mistake.
    const file = state.test ? path.join(STATE_DIR, `${name}.json`) : path.join("data", "tags", `${name}.tsv`);
    await writeFile(
      file,
      state.test
        ? JSON.stringify({ model: state.model, batchId: state.batchId, answers })
        : `# ${model.label} tags (${model.id}, batch ${state.batchId}). card_id, tag, confidence.\n${rows.join("\n")}\n`,
    );
    state.collected = true;
    await writeBatches(batches);
    await writeFile(processedFile(state.model ?? "haiku"), JSON.stringify([...processed]));

    const cost = (inputTokens * model.price.input + outputTokens * model.price.output) / 1e6;
    console.log(
      `Batch ${state.batchId}: ${Object.keys(state.cards).length} cards, ${tagged} tagged, ${rows.length} tags, ${failed.length} failed.`,
    );
    console.log(`  Tokens: ${inputTokens} in, ${outputTokens} out ≈ $${cost.toFixed(2)} at batch prices.`);
    if (failed.length) console.log(`  Failed (submit again to retry): ${failed.slice(0, 5).join(", ")}…`);
    console.log(
      state.test
        ? "  Compare with Haiku: npm run tags:ai -- compare"
        : `  Import with: npm run tags:import -- --file=${file} --source=ai${state.model && state.model !== "haiku" ? " --replace" : ""}`,
    );
  }
}

const runName = (b: Batch) =>
  `ai-${b.model ?? "haiku"}${b.test ? "-test" : ""}-${b.createdAt.slice(0, 10)}-${b.batchId.slice(-6)}`;

/** Cards with an image that Haiku has answered, in a fixed random order (the same for each seed). */
async function sampleCards(size: number, seed: number) {
  const answered = new Set(await readJson<string[]>(PROCESSED_FILE, []));
  const db = supabase();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("card_tags")
      .select("card_id")
      .range(from, from + 999);
    if (error) throw error;
    for (const row of data) answered.add(row.card_id);
    if (data.length < 1000) break;
  }
  const cards: { id: string; imageUrl: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("cards")
      .select("id, card_images!inner(base_url)")
      .eq("has_image", true)
      .order("id")
      .range(from, from + 999);
    if (error) throw error;
    for (const card of data as unknown as { id: string; card_images: { base_url: string }[] }[]) {
      if (answered.has(card.id))
        cards.push({ id: card.id, imageUrl: `${card.card_images[0].base_url}/low.webp` });
    }
    if (data.length < 1000) break;
  }
  // mulberry32, a tiny seeded generator, so a dry run and the real run pick the same cards.
  let state = seed >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards.slice(0, size);
}

/**
 * Tags a random sample with another model, to compare with Haiku. The cost is estimated first
 * with the free token-counting endpoint, and nothing is submitted above --max-cost.
 */
async function test() {
  const model = modelArg("sonnet");
  const size = Number(arg("sample") ?? 200);
  const maxCost = Number(arg("max-cost") ?? 1);
  await mkdir(IMAGE_DIR, { recursive: true });

  const cards = await sampleCards(size, Number(arg("seed") ?? 1));
  const images = new Map<string, string>();
  await mapPool(cards, 6, async (card) => {
    const data = await imageData(card);
    if (data) images.set(card.id, data);
  });
  const chosen = cards.filter((card) => images.has(card.id));

  const client = new Anthropic();
  const { inputPerCard, perCard } = await costPerCard(
    client,
    chosen.map((card) => images.get(card.id)!),
    model,
  );
  console.log(
    `${chosen.length} cards with ${MODELS[model].label}: about ${Math.round(inputPerCard)} input tokens per card, ≈ $${(perCard * chosen.length).toFixed(2)} at batch prices.`,
  );
  console.log(`  Every card (about 20,000) would be ≈ $${(perCard * 20000).toFixed(2)}.`);
  if (args.includes("--dry-run")) return console.log("Dry run: nothing submitted.");
  if (perCard * chosen.length > maxCost)
    return console.log(`Above --max-cost=${maxCost}; nothing submitted. Raise it or lower --sample.`);

  const ids: Record<string, string> = {};
  const requests = chosen.map((card, i) => {
    const customId = `card-${i}`;
    ids[customId] = card.id;
    return request(customId, images.get(card.id)!, model);
  });
  const batch = await client.messages.batches.create({ requests });
  const batches = await readBatches();
  batches.push({ batchId: batch.id, createdAt: new Date().toISOString(), cards: ids, model, test: true });
  await writeBatches(batches);
  console.log(
    `Submitted ${requests.length} test cards as batch ${batch.id}. Check with: npm run tags:ai -- status`,
  );
}

type Answer = { tag: string; confidence: string };

const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/**
 * A page with each card of the latest test run beside Haiku's tags and those of every other model
 * tested on the same cards (the latest run per model), so a person can judge which is right.
 */
async function compare() {
  const runs = (await readBatches()).filter((b) => b.test && b.collected);
  const run = runs.at(-1);
  if (!run) return console.log("No collected test run yet. Start one with: npm run tags:ai -- test");
  const name = runName(run);
  const answersOf = async (b: Batch) =>
    (
      await readJson<{ answers: Record<string, Answer[]> }>(path.join(STATE_DIR, `${runName(b)}.json`), {
        answers: {},
      })
    ).answers;
  const cardIds = Object.keys(await answersOf(run));
  const tested = new Map<ModelName, Record<string, Answer[]>>();
  for (const b of runs) {
    const answers = await answersOf(b);
    if (cardIds.every((id) => id in answers)) tested.set(b.model ?? "sonnet", answers);
  }

  const db = supabase();
  const haiku = new Map<string, Answer[]>();
  const cards = new Map<string, { name: string; image: string }>();
  for (let i = 0; i < cardIds.length; i += 100) {
    const chunk = cardIds.slice(i, i + 100);
    const [tagRows, cardRows] = await Promise.all([
      db.from("card_tags").select("card_id, confidence, tags!inner(slug)").in("card_id", chunk),
      db.from("cards").select("id, name_en, card_images!inner(base_url)").in("id", chunk),
    ]);
    if (tagRows.error) throw tagRows.error;
    if (cardRows.error) throw cardRows.error;
    for (const row of tagRows.data as unknown as {
      card_id: string;
      confidence: number;
      tags: { slug: string };
    }[])
      haiku.set(row.card_id, [
        ...(haiku.get(row.card_id) ?? []),
        { tag: row.tags.slug, confidence: row.confidence > 0.8 ? "high" : "medium" },
      ]);
    for (const card of cardRows.data as unknown as {
      id: string;
      name_en: string;
      card_images: { base_url: string }[];
    }[])
      cards.set(card.id, { name: card.name_en, image: `${card.card_images[0].base_url}/high.webp` });
  }

  const models: [string, (id: string) => Answer[]][] = [
    ["Haiku", (id) => haiku.get(id) ?? []],
    ...[...tested].map(
      ([model, answers]) =>
        [MODELS[model].label.replace("Claude ", ""), (id: string) => answers[id]] as [
          string,
          (id: string) => Answer[],
        ],
    ),
  ];
  const title = models.map(([label]) => label).join(" vs ");
  const tagSet = (list: Answer[]) =>
    list
      .map((t) => t.tag)
      .sort()
      .join(",");
  let same = 0;
  const articles = cardIds.map((id) => {
    const lists = models.map(([, of]) => of(id));
    const agree = lists.every((list) => tagSet(list) === tagSet(lists[0]));
    if (agree) same++;
    // Green when at least one other model gave the tag too, red when this model alone did.
    const rows = models.map(([label], i) => {
      const chips = lists[i].map((t) => {
        const shared = lists.some((other, j) => j !== i && other.some((o) => o.tag === t.tag));
        return `<span class="chip ${shared ? "both" : "only"} ${t.confidence}">${escapeHtml(t.tag)}</span>`;
      });
      return `<p><b>${escapeHtml(label)}</b> ${chips.join(" ") || "<i>no tags</i>"}</p>`;
    });
    const card = cards.get(id);
    return `<article class="${agree ? "agree" : "differ"}"><img src="${escapeHtml(card?.image ?? "")}" alt="" loading="lazy">
<div><h2>${escapeHtml(card?.name ?? id)} <small>${escapeHtml(id)}</small></h2>
${rows.join("")}</div></article>`;
  });

  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
body{font:15px/1.5 system-ui,sans-serif;margin:0 auto;max-width:1100px;padding:24px 16px;background:#14121c;color:#ece9f5}
header p{color:#b5b0c7;max-width:70ch}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}
article{display:flex;gap:12px;background:#1f1c2b;border:1px solid #333047;border-radius:14px;padding:10px}
article.agree{opacity:.5}img{width:120px;border-radius:6px;align-self:start}
h2{font-size:15px;margin:0 0 6px}small{color:#8d88a3;font-weight:400}p{margin:4px 0}
.chip{display:inline-block;border-radius:99px;padding:0 8px;margin:2px 0;font-size:13px}
.both{background:#2c4a3a;color:#bff0d4}.only{background:#5a2f3a;color:#ffd0da}.medium{font-style:italic;opacity:.8}
label{display:inline-flex;gap:6px;margin:8px 0 16px}body.hide .agree{display:none}
</style>
<header><h1>${escapeHtml(title)}</h1>
<p>${cardIds.length} random cards; all models gave the same tags on ${same}. Green: another model gave the tag too.
Red: only this model did. Italic: that model was unsure (medium). Faded: the same answer from all.</p>
<label><input type="checkbox" onchange="document.body.classList.toggle('hide',this.checked)"> Only show differences</label></header>
<div class="grid">${articles.join("\n")}</div></html>`;
  const file = path.join(STATE_DIR, `compare-${name}.html`);
  await writeFile(file, html);
  console.log(`${cardIds.length} cards, the same tags on ${same}. Open: ${file}`);
}

const commands: Record<string, () => Promise<unknown>> = { submit, status, collect, test, compare };
if (!commands[command]) {
  console.error(
    "Usage: npm run tags:ai -- submit [--limit=N] | status | collect | test [--model=sonnet --sample=200 --dry-run] | compare",
  );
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
