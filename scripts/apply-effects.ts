/**
 * Recomputes the automatic holo effect profile of every card from the rules in
 * src/lib/catalog/effects.ts, without re-importing from TCGdex. Run after changing the rules.
 * Admin overrides are kept (the database applies them on top).
 *
 *   npm run effects:apply              # update changed cards
 *   npm run effects:apply -- --dry-run # only report
 */
import { createClient } from "@supabase/supabase-js";
import { goldSecretStart, resolveEffectProfile } from "../src/lib/catalog/effects";

type Row = {
  id: string;
  set_id: string;
  local_id: string;
  name_en: string;
  category: string;
  trainer_type: string | null;
  rarity_code: string | null;
  variants: Record<string, boolean> | null;
  effect_profile_auto: string;
  sets: { card_count_official: number | null };
};

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });

  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("cards")
      .select(
        "id, set_id, local_id, name_en, category, trainer_type, rarity_code, variants, effect_profile_auto, sets!inner(card_count_official)",
      )
      .order("id")
      .range(from, from + 999);
    if (error) throw error;
    rows.push(...(data as unknown as Row[]));
    if (data.length < 1000) break;
  }

  const bySet = Map.groupBy(rows, (row) => row.set_id);
  const goldFrom = new Map(
    [...bySet].map(([setId, cards]) => [
      setId,
      goldSecretStart(
        cards.map((c) => ({
          name: c.name_en,
          rarityCode: c.rarity_code,
          category: c.category,
          trainerType: c.trainer_type,
          localId: c.local_id,
        })),
      ),
    ]),
  );

  const changes = new Map<string, string[]>();
  const totals = new Map<string, number>();
  for (const row of rows) {
    const profile = resolveEffectProfile({
      id: row.id,
      rarityCode: row.rarity_code,
      localId: row.local_id,
      officialCount: row.sets.card_count_official,
      variants: row.variants,
      goldFrom: goldFrom.get(row.set_id) ?? null,
    });
    totals.set(profile, (totals.get(profile) ?? 0) + 1);
    if (profile !== row.effect_profile_auto) changes.set(profile, [...(changes.get(profile) ?? []), row.id]);
  }

  console.log(`Cards: ${rows.length}`);
  console.table(Object.fromEntries([...totals].sort((a, b) => b[1] - a[1])));
  const changed = [...changes.values()].reduce((n, ids) => n + ids.length, 0);
  console.log(`${changed} cards ${dryRun ? "would change" : "changed"}.`);
  if (dryRun) return;

  for (const [profile, ids] of changes) {
    for (let i = 0; i < ids.length; i += 200) {
      const { error } = await db
        .from("cards")
        .update({ effect_profile_auto: profile })
        .in("id", ids.slice(i, i + 200));
      if (error) throw error;
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
