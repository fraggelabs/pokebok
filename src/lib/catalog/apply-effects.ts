import type { SupabaseClient } from "@supabase/supabase-js";
import { goldSecretStart, resolveEffectProfile } from "./effects";

/**
 * Recomputes the automatic holo effect of every card from the rules in effects.ts, without
 * re-importing from TCGdex. Admin overrides are kept, as the database applies them on top. Used by
 * `npm run effects:apply` and the System page in the admin area.
 */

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

export type EffectChange = {
  id: string;
  name: string;
  setId: string;
  rarityCode: string | null;
  from: string;
  to: string;
};

export type EffectPlan = { cards: number; totals: Map<string, number>; changes: EffectChange[] };

const PAGE = 1000;
const WRITE_BATCH = 200;

/** Reads every card and works out which ones the rules would change. Writes nothing. */
export async function planEffectChanges(db: SupabaseClient): Promise<EffectPlan> {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("cards")
      .select(
        "id, set_id, local_id, name_en, category, trainer_type, rarity_code, variants, effect_profile_auto, sets!inner(card_count_official)",
      )
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`cards: ${error.message}`);
    rows.push(...(data as unknown as Row[]));
    if (data.length < PAGE) break;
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

  const totals = new Map<string, number>();
  const changes: EffectChange[] = [];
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
    if (profile !== row.effect_profile_auto)
      changes.push({
        id: row.id,
        name: row.name_en,
        setId: row.set_id,
        rarityCode: row.rarity_code,
        from: row.effect_profile_auto,
        to: profile,
      });
  }
  return { cards: rows.length, totals, changes };
}

export async function applyEffectChanges(db: SupabaseClient, changes: EffectChange[]): Promise<void> {
  for (const [profile, group] of Map.groupBy(changes, (change) => change.to)) {
    for (let i = 0; i < group.length; i += WRITE_BATCH) {
      const { error } = await db
        .from("cards")
        .update({ effect_profile_auto: profile })
        .in(
          "id",
          group.slice(i, i + WRITE_BATCH).map((change) => change.id),
        );
      if (error) throw new Error(`cards: ${error.message}`);
    }
  }
}

export type EffectChangeGroup = {
  setId: string;
  rarityCode: string | null;
  from: string;
  to: string;
  cards: EffectChange[];
};

/** Changes by set, rarity and effect, so a long list can be read at a glance. */
export function groupEffectChanges(changes: EffectChange[]): EffectChangeGroup[] {
  const groups = Map.groupBy(changes, (c) => `${c.setId}|${c.rarityCode}|${c.from}|${c.to}`);
  return [...groups.values()]
    .map((cards) => ({
      setId: cards[0].setId,
      rarityCode: cards[0].rarityCode,
      from: cards[0].from,
      to: cards[0].to,
      cards,
    }))
    .sort((a, b) => a.setId.localeCompare(b.setId) || a.to.localeCompare(b.to));
}
