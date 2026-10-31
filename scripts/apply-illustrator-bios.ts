/**
 * Writes the curated illustrator bios in data/illustrator-bios.json (slug → text) to the database.
 * Illustrators not in the file keep their bio; admins can still edit any bio afterwards.
 *
 *   npm run bios:apply
 */
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

async function main() {
  const bios = JSON.parse(await readFile("data/illustrator-bios.json", "utf8")) as Record<string, string>;
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
  let updated = 0;
  const missing: string[] = [];
  for (const [slug, bio] of Object.entries(bios)) {
    if (slug.startsWith("_")) continue;
    if (bio.length > 600) throw new Error(`Bio for ${slug} is longer than 600 characters`);
    const { data, error } = await db
      .from("illustrators")
      .update({ bio_en: bio })
      .eq("slug", slug)
      .select("slug");
    if (error) throw error;
    if (data.length) updated++;
    else missing.push(slug);
  }
  console.log(`${updated} bios written.${missing.length ? ` Unknown slugs: ${missing.join(", ")}` : ""}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
