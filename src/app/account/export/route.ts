import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * GDPR data export: everything we store about the signed-in user, as a JSON download.
 * All reads go through RLS with the user's own session.
 */
export async function GET() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const [{ data: user }, profile, collection, wishlist] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("profiles").select("display_name, currency, created_at, updated_at").maybeSingle(),
    fetchAll("collection_items"),
    fetchAll("wishlist_items"),
  ]);

  async function fetchAll(table: "collection_items" | "wishlist_items") {
    const rows: { card_id: string; added_at: string }[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from(table)
        .select("card_id, added_at")
        .order("added_at")
        .range(from, from + 999);
      if (error) throw error;
      rows.push(...data);
      if (data.length < 1000) return rows;
    }
  }

  const body = {
    exported_at: new Date().toISOString(),
    account: {
      email: user.user?.email ?? null,
      created_at: user.user?.created_at ?? null,
      last_sign_in_at: user.user?.last_sign_in_at ?? null,
    },
    profile: profile.data,
    collection,
    wishlist,
  };

  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="pokebok-export-${body.exported_at.slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
