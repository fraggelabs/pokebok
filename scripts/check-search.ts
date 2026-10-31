/**
 * Checks search quality against the live database with typical collector queries.
 * Uses the public (anonymous) key, exactly like the website.
 *
 *   npm run check:search
 */
import { createClient } from "@supabase/supabase-js";
import { normalizeSearchText } from "../src/lib/catalog/search";

type Expectation = { query: string; expectId?: string; expectNameIncludes?: string; minHits?: number };

const EXPECTATIONS: Expectation[] = [
  { query: "Charizard", expectNameIncludes: "Charizard" },
  { query: "Charizard ex", expectId: "sv03.5-199" },
  { query: "charzard", expectNameIncludes: "Charizard" },
  { query: "Pikachu", expectNameIncludes: "Pikachu" },
  { query: "pikchu", expectNameIncludes: "Pikachu" },
  { query: "Flabebe", expectNameIncludes: "Flabébé" },
  { query: "151 199", expectId: "sv03.5-199" },
  { query: "MEW 199", expectId: "sv03.5-199" },
  { query: "sv03.5-199", expectId: "sv03.5-199" },
  { query: "151", expectId: "sv03.5-001", minHits: 150 },
  { query: "Silver Tempest", expectId: "swsh12-186", minHits: 150 },
  { query: "miki kudo", expectId: "sv03.5-199" },
  { query: "Iono", expectNameIncludes: "Iono" },
  { query: "Mewtwo", expectNameIncludes: "Mewtwo" },
];

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase URL and publishable key must be set (.env.local).");
  const db = createClient(url, key, { auth: { persistSession: false } });

  let failures = 0;
  for (const e of EXPECTATIONS) {
    const { data, error } = await db.rpc("search_cards", {
      q: normalizeSearchText(e.query),
      with_images_only: true,
      max_results: 200,
    });
    if (error) throw error;
    const rows = (data ?? []) as { id: string; name_en: string }[];
    const problems: string[] = [];
    if (e.expectId && !rows.some((r) => r.id === e.expectId)) problems.push(`missing ${e.expectId}`);
    if (e.expectNameIncludes && !rows[0]?.name_en?.includes(e.expectNameIncludes))
      problems.push(`top hit "${rows[0]?.name_en}" lacks "${e.expectNameIncludes}"`);
    if (e.minHits && rows.length < e.minHits) problems.push(`only ${rows.length} hits`);
    if (problems.length) failures++;
    const top = rows
      .slice(0, 2)
      .map((r) => `${r.id} ${r.name_en}`)
      .join("; ");
    console.log(
      `${problems.length ? "FAIL" : "ok  "} ${e.query.padEnd(18)} ${String(rows.length).padStart(3)} | ${top}`,
    );
    for (const p of problems) console.log(`       ${p}`);
  }
  console.log(`\n${EXPECTATIONS.length - failures}/${EXPECTATIONS.length} passed`);
  if (failures) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
