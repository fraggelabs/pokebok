"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminClient } from "@/lib/admin/privileged";
import { logCacheRefresh, logEffectUpdate, type CacheRefreshReason } from "@/lib/admin/system";
import { readString } from "@/lib/auth/validation";
import { applyEffectChanges, planEffectChanges } from "@/lib/catalog/apply-effects";
import { runDailySync, type SyncResult } from "@/lib/import/daily-sync";
import { announceImport } from "@/lib/indexnow";

/**
 * The System page's actions. These write with the secret key, which the database's own admin rule
 * doesn't apply to, so each gets it through requireAdminClient(), which checks the role first.
 */

const PAGE = "/admin/system";

type Db = Awaited<ReturnType<typeof requireAdminClient>>;

async function refreshCache(db: Db, reason: CacheRefreshReason) {
  updateTag("catalog");
  updateTag("discovery");
  await logCacheRefresh(db, reason);
}

export async function refreshCacheNow() {
  const db = await requireAdminClient();
  await refreshCache(db, "button");
  redirect(`${PAGE}?done=cache`);
}

export async function importNow() {
  const db = await requireAdminClient();
  let result: SyncResult;
  try {
    result = await runDailySync(db);
    const changedSetIds = [...new Set([...result.importedSets, ...result.logoSets])];
    if (changedSetIds.length) {
      updateTag("catalog-lists");
      for (const setId of changedSetIds) updateTag(`set:${setId}`);
      await logCacheRefresh(db, "import");
    }
    if (result.importedSets.length) {
      const indexNow = await announceImport(db, result.importedSets);
      if (indexNow.failed) console.error("IndexNow failed", indexNow.failed);
    }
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
  const db = await requireAdminClient();
  const expected = Number(readString(formData, "expected"));
  let applied: number | null = null;
  try {
    const { changes } = await planEffectChanges(db);
    if (changes.length === expected) {
      await applyEffectChanges(db, changes);
      applied = changes.length;
      await logEffectUpdate(db, applied);
      if (applied) await refreshCache(db, "effect update");
    }
  } catch (error) {
    console.error("Effect update from the System page failed", error);
    redirect(`${PAGE}?error=effects`);
  }
  redirect(applied === null ? `${PAGE}?effects=preview&changed=1` : `${PAGE}?done=effects&cards=${applied}`);
}
