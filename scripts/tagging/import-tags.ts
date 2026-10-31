/**
 * Loads artwork tags from a TSV file (card_id, tag_slug, confidence) into card_tags.
 *
 *   npm run tags:import -- --file=data/tags/ai-pilot-2026-10-31.tsv --source=ai
 *
 * high → approved (shown on the site), medium → pending (waits in the admin review queue).
 * With --review every row waits for review, whatever its confidence.
 * Existing rows are never overwritten, so admin decisions (approve/reject) survive re-runs.
 */
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const arg = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const reviewAll = args.includes("--review");

async function main() {
  const file = arg("file");
  const source = arg("source") ?? "manual";
  if (!file || !["ai", "manual"].includes(source))
    throw new Error("Usage: --file=path.tsv --source=ai|manual");

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
  const { data: tags, error } = await db.from("tags").select("id, slug");
  if (error) throw error;
  const tagId = new Map(tags.map((t) => [t.slug, t.id as number]));

  const rows = (await readFile(file, "utf8"))
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.startsWith("#"))
    .map((line) => {
      const [cardId, slug, confidence] = line.split("\t");
      const id = tagId.get(slug);
      if (!id) throw new Error(`Unknown tag "${slug}" in: ${line}`);
      const high = confidence === "high";
      return {
        card_id: cardId,
        tag_id: id,
        source,
        status: high && !reviewAll ? "approved" : "pending",
        confidence: high ? 0.9 : 0.6,
        reviewed_at: null,
      };
    });

  const { error: upsertError, count } = await db
    .from("card_tags")
    .upsert(rows, { onConflict: "card_id,tag_id", ignoreDuplicates: true, count: "exact" });
  if (upsertError) throw upsertError;
  console.log(
    `${rows.length} rows read; ${count ?? "?"} new. Approved: ${rows.filter((r) => r.status === "approved").length}, pending review: ${rows.filter((r) => r.status === "pending").length}.`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
