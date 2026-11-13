import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { connection, NextResponse, type NextRequest } from "next/server";
import { logCacheRefresh } from "@/lib/admin/system";
import { runDailySync } from "@/lib/import/daily-sync";
import { announceImport } from "@/lib/indexnow";
import { createAdminClient } from "@/lib/supabase/admin";

// Vercel Hobby allows up to 300 s per invocation; the sync's card budget keeps well under that.
export const maxDuration = 300;

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Daily job (vercel.json → crons). Vercel calls it with "Authorization: Bearer $CRON_SECRET".
 * Imports new or changed sets and new set logos, refreshes the catalog cache when something changed and announces
 * the changed pages through IndexNow.
 */
export async function GET(request: NextRequest) {
  await connection();
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const db = createAdminClient();
    const result = await runDailySync(db);
    // A set's new logo shows on its tile and page, and both are cached.
    if (result.importedSets.length || result.logoSets.length) {
      revalidateTag("catalog", "max");
      await logCacheRefresh(db, "import");
    }
    if (result.importedSets.length) {
      // Tell Bing and others about the new pages; the sitemap's dates cover Google.
      const indexNow = await announceImport(db, result.importedSets);
      if (indexNow.failed) console.error("IndexNow failed", indexNow.failed);
      return NextResponse.json({ ...result, indexNow });
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error("Daily sync failed", error);
    return NextResponse.json({ error: "Sync failed" }, { status: 500 });
  }
}
