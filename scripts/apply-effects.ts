/**
 * Recomputes the automatic holo effect profile of every card from the rules in
 * src/lib/catalog/effects.ts, without re-importing from TCGdex. Run after changing the rules.
 * Admin overrides are kept (the database applies them on top). The System page in the admin area
 * does the same.
 *
 *   npm run effects:apply              # update changed cards
 *   npm run effects:apply -- --dry-run # only report
 */
import { createClient } from "@supabase/supabase-js";
import { applyEffectChanges, planEffectChanges } from "../src/lib/catalog/apply-effects";

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });

  const { cards, totals, changes } = await planEffectChanges(db);
  console.log(`Cards: ${cards}`);
  console.table(Object.fromEntries([...totals].sort((a, b) => b[1] - a[1])));
  console.log(`${changes.length} cards ${dryRun ? "would change" : "changed"}.`);
  if (!dryRun) await applyEffectChanges(db, changes);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
