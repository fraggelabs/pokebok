"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { logCacheRefresh, logEffectUpdate, type CacheRefreshReason } from "@/lib/admin/system";
import { readString } from "@/lib/auth/validation";
import { applyEffectChanges, planEffectChanges } from "@/lib/catalog/apply-effects";
import { runDailySync, type SyncResult } from "@/lib/import/daily-sync";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The System page's actions. Each checks the role first, as these write with the secret key and
 * the database's own admin rule doesn't apply to it.
 */

const PAGE = "/admin/system";

async function refreshCache(reason: CacheRefreshReason) {
  updateTag("catalog");
  updateTag("discovery");
  await logCacheRefresh(reason);
}

export async function refreshCacheNow() {
  await requireAdmin();
  await refreshCache("button");
  redirect(`${PAGE}?done=cache`);
}

export async function importNow() {
  await requireAdmin();
  let result: SyncResult;
  try {
    result = await runDailySync(createAdminClient());
    if (result.importedSets.length) await refreshCache("import");
  } catch (error) {
    console.error("Import from the System page failed", error);
    redirect(`${PAGE}?error=sync`);
  }
  redirect(
    `${PAGE}?done=sync&cards=${result.importedCards}&sets=${result.importedSets.length}&deferred=${result.deferredSets.length}`,
  );
}

/** Applies what the admin just reviewed; if the list has changed since, shows it again instead. */
export async function applyEffects(formData: FormData) {
  await requireAdmin();
  const expected = Number(readString(formData, "expected"));
  const db = createAdminClient();
  let applied: number | null = null;
  try {
    const { changes } = await planEffectChanges(db);
    if (changes.length === expected) {
      await applyEffectChanges(db, changes);
      applied = changes.length;
      await logEffectUpdate(applied);
      if (applied) await refreshCache("effect update");
    }
  } catch (error) {
    console.error("Effect update from the System page failed", error);
    redirect(`${PAGE}?error=effects`);
  }
  redirect(applied === null ? `${PAGE}?effects=preview&changed=1` : `${PAGE}?done=effects&cards=${applied}`);
}
