/**
 * Tags card artwork with Claude Haiku 5.5 through the Message Batches API (50% cheaper, runs
 * asynchronously, usually within an hour). Needs ANTHROPIC_API_KEY in .env.local.
 *
 *   npm run tags:ai -- submit --limit=20       try a small sample first
 *   npm run tags:ai -- submit                  every card with an image and no tags yet
 *   npm run tags:ai -- status                  progress of the last batch
 *   npm run tags:ai -- collect                 write the results to data/tags/ and import them
 *
 * Cards are sent as their TCGdex gallery image (245×337 webp) by URL. The answer is constrained to
 * a JSON schema with our tag list. "high" tags are approved straight away, "medium" ones wait at
 * /admin/review (scripts/tagging/import-tags.ts). Cards that already have tags are skipped, so
 * re-running only covers new cards. State lives in .cache/ai-tag/.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";

const MODEL = "claude-haiku-5-5";
const STATE_DIR = path.join(process.cwd(), ".cache", "ai-tag");
const STATE_FILE = path.join(STATE_DIR, "last-batch.json");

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

type State = { batchId: string; createdAt: string; cards: Record<string, string> };

const args = process.argv.slice(2);
const command = args[0];
const arg = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

function supabase() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
}

/** Cards with an image and no tags at all (approved, pending or rejected), newest sets first. */
async function untaggedCards(limit?: number): Promise<{ id: string; imageUrl: string }[]> {
  const db = supabase();
  const tagged = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("card_tags")
      .select("card_id")
      .range(from, from + 999);
    if (error) throw error;
    for (const row of data) tagged.add(row.card_id);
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
      if (!tagged.has(card.id))
        cards.push({ id: card.id, imageUrl: `${card.card_images[0].base_url}/low.webp` });
    }
    if (data.length < 1000) break;
  }
  return limit ? cards.slice(0, limit) : cards;
}

async function submit() {
  const limit = arg("limit") ? Number(arg("limit")) : undefined;
  const cards = await untaggedCards(limit);
  if (cards.length === 0) return console.log("Every card with an image already has tags.");

  // custom_id allows only letters, digits, _ and -; card ids contain dots, so map by index.
  const ids: Record<string, string> = {};
  const requests: Anthropic.Messages.BatchCreateParams.Request[] = cards.map((card, i) => {
    const customId = `card-${i}`;
    ids[customId] = card.id;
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
              { type: "image", source: { type: "url", url: card.imageUrl } },
              { type: "text", text: "Tag this card's artwork." },
            ],
          },
        ],
      },
    };
  });

  const client = new Anthropic();
  const batch = await client.messages.batches.create({ requests });
  await mkdir(STATE_DIR, { recursive: true });
  const state: State = { batchId: batch.id, createdAt: new Date().toISOString(), cards: ids };
  await writeFile(STATE_FILE, JSON.stringify(state));
  console.log(`Submitted ${cards.length} cards as batch ${batch.id}.`);
  console.log("Check progress with: npm run tags:ai -- status");
}

async function readState(): Promise<State> {
  try {
    return JSON.parse(await readFile(STATE_FILE, "utf8")) as State;
  } catch {
    throw new Error("No batch submitted yet. Run: npm run tags:ai -- submit --limit=20");
  }
}

async function status() {
  const { batchId } = await readState();
  const batch = await new Anthropic().messages.batches.retrieve(batchId);
  const c = batch.request_counts;
  console.log(
    `Batch ${batchId}: ${batch.processing_status}. Done ${c.succeeded}, errored ${c.errored}, still processing ${c.processing}, expired ${c.expired}.`,
  );
  if (batch.processing_status === "ended") console.log("Next: npm run tags:ai -- collect");
}

async function collect() {
  const state = await readState();
  const client = new Anthropic();
  const batch = await client.messages.batches.retrieve(state.batchId);
  if (batch.processing_status !== "ended") {
    return console.log(
      `Batch is still ${batch.processing_status}; try again later (npm run tags:ai -- status).`,
    );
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
  const cost = (inputTokens * PRICE_PER_MTOK.input + outputTokens * PRICE_PER_MTOK.output) / 1e6;
  console.log(
    `${Object.keys(state.cards).length} cards: ${tagged} tagged, ${rows.length} tags, ${failed.length} failed.`,
  );
  console.log(`Tokens: ${inputTokens} in, ${outputTokens} out ≈ $${cost.toFixed(2)} at batch prices.`);
  if (failed.length) console.log(`Failed (re-run submit to retry them): ${failed.slice(0, 20).join(", ")}`);
  console.log(`Written to ${file}. Import with: npm run tags:import -- --file=${file} --source=ai`);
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
