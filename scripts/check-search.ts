/**
 * Checks search quality against the live database with the queries from the product brief.
 * Uses the public (anonymous) key, exactly like the website.
 *
 *   npm run check:search
 */
import { createClient } from "@supabase/supabase-js";
import { normalizeSearchText } from "../src/lib/catalog/search";

type Expectation = { query: string; expectId?: string; expectNameIncludes?: string; minHits?: number };

const EXPECTATIONS: Expectation[] = [
  { query: "Charizard", expectId: "SV2a-006" },
  { query: "リザードン", expectId: "SV2a-006" },
  { query: "りざーどん", expectId: "SV2a-006" },
  { query: "ﾘｻﾞｰﾄﾞﾝ", expectId: "SV2a-006" },
  { query: "Lizardon", expectId: "SV2a-006" },
  { query: "charzard", expectNameIncludes: "Charizard" },
  { query: "Pikachu", expectNameIncludes: "Pikachu" },
  { query: "ピカチュウ", expectNameIncludes: "Pikachu" },
  { query: "pikchu", expectNameIncludes: "Pikachu" },
  { query: "SV2a 006", expectId: "SV2a-006" },
  { query: "SV2a-201", expectId: "SV2a-201" },
  { query: "Pokemon Card 151", expectId: "SV2a-001", minHits: 100 },
  { query: "ポケモンカード151", expectId: "SV2a-001", minHits: 100 },
  { query: "miki kudo", expectId: "SV2a-201" },
  { query: "Iono", expectNameIncludes: "Iono" },
  { query: "ナンジャモ", expectNameIncludes: "Iono" },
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
      with_images_only: false,
      max_results: 200,
    });
    if (error) throw error;
    const rows = (data ?? []) as { id: string; name_en: string | null }[];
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
