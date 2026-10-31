/**
 * Holo effect overrides against the real database, with throwaway users.
 * Uses a common card whose automatic finish is "none".
 */
import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const anon = createClient(url, publishableKey, { auth: { persistSession: false } });

const CARD = "sv03.5-001";
const created: string[] = [];

async function signIn(role?: "admin"): Promise<SupabaseClient> {
  const email = `effects-test-${randomUUID()}@example.com`;
  const password = randomBytes(24).toString("base64url");
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: role ? { role } : {},
  });
  if (error) throw error;
  created.push(data.user.id);
  const db = createClient(url, publishableKey, { auth: { persistSession: false } });
  const { error: signInError } = await db.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return db;
}

const shown = async () =>
  (await anon.from("cards").select("effect_profile, effect_profile_auto").eq("id", CARD).single()).data;

let userDb: SupabaseClient;
let adminDb: SupabaseClient;

beforeAll(async () => {
  [userDb, adminDb] = await Promise.all([signIn(), signIn("admin")]);
  await admin.from("card_effect_overrides").delete().eq("card_id", CARD);
});

afterAll(async () => {
  await admin.from("card_effect_overrides").delete().eq("card_id", CARD);
  await Promise.all(created.map((id) => admin.auth.admin.deleteUser(id)));
});

describe("card effect overrides", () => {
  it("are read-only for visitors and regular users", async () => {
    const asUser = await userDb
      .from("card_effect_overrides")
      .insert({ card_id: CARD, effect_profile: "gold" });
    const asAnon = await anon.from("card_effect_overrides").insert({ card_id: CARD, effect_profile: "gold" });
    const direct = await userDb.from("cards").update({ effect_profile: "gold" }).eq("id", CARD).select();
    expect(asUser.error).not.toBeNull();
    expect(asAnon.error).not.toBeNull();
    expect(direct.error ?? direct.data?.length === 0).toBeTruthy();
    expect((await shown())?.effect_profile).toBe("none");
  });

  it("change the shown finish for an admin and survive a re-import", async () => {
    const { error } = await adminDb
      .from("card_effect_overrides")
      .insert({ card_id: CARD, effect_profile: "shiny", note: "test" });
    expect(error).toBeNull();
    expect(await shown()).toEqual({ effect_profile: "shiny", effect_profile_auto: "none" });

    // The import rewrites the automatic value; the override still wins.
    await admin.from("cards").update({ effect_profile_auto: "none" }).eq("id", CARD);
    expect((await shown())?.effect_profile).toBe("shiny");

    await adminDb.from("card_effect_overrides").delete().eq("card_id", CARD);
    expect((await shown())?.effect_profile).toBe("none");
  });

  it("reject unknown profiles", async () => {
    const { error } = await adminDb
      .from("card_effect_overrides")
      .insert({ card_id: CARD, effect_profile: "sparkly" });
    expect(error).not.toBeNull();
  });
});
