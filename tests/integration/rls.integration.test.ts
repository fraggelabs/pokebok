/**
 * Verifies private data isolation against the staging Supabase project:
 * two throwaway users (created with the secret key, deleted afterwards) try to read and
 * change each other's collection, wishlist and profile through the public API.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { assertStagingUrl, TEST_CAPTCHA_TOKEN } from "../guard/staging-env";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
assertStagingUrl(url); // staging only (see tests/guard/staging-env.ts)
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const secretKey = process.env.SUPABASE_SECRET_KEY!;

const admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
const anon = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });

type TestUser = { id: string; db: SupabaseClient };
let alice: TestUser;
let bob: TestUser;

async function createTestUser(): Promise<TestUser> {
  const email = `rls-test-${randomUUID()}@example.com`;
  const password = `${randomBytes(18).toString("base64url")}Aa1!`; // meets the Auth password rules
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const db = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: signInError } = await db.auth.signInWithPassword({
    email,
    password,
    options: { captchaToken: TEST_CAPTCHA_TOKEN },
  });
  if (signInError) throw signInError;
  return { id: data.user.id, db };
}

beforeAll(async () => {
  [alice, bob] = await Promise.all([createTestUser(), createTestUser()]);
  const { error } = await alice.db.from("collection_items").insert({ card_id: "sv03.5-199" });
  if (error) throw error;
  const { error: wishError } = await alice.db.from("wishlist_items").insert({ card_id: "sv03.5-006" });
  if (wishError) throw wishError;
});

afterAll(async () => {
  await Promise.all([alice, bob].filter(Boolean).map((u) => admin.auth.admin.deleteUser(u.id)));
});

describe("collection and wishlist isolation", () => {
  it("lets a user read their own items", async () => {
    const { data } = await alice.db.from("collection_items").select("card_id, user_id");
    expect(data).toEqual([{ card_id: "sv03.5-199", user_id: alice.id }]);
  });

  it("hides other users' items", async () => {
    const collection = await bob.db.from("collection_items").select("card_id");
    const wishlist = await bob.db.from("wishlist_items").select("card_id");
    expect(collection.data).toEqual([]);
    expect(wishlist.data).toEqual([]);
  });

  it("hides everything from anonymous visitors", async () => {
    const { data, error } = await anon.from("collection_items").select("card_id");
    expect(data ?? []).toEqual([]);
    expect(error?.code).toBe("42501"); // permission denied
  });

  it("rejects writing rows for another user", async () => {
    const { error } = await bob.db
      .from("collection_items")
      .insert({ user_id: alice.id, card_id: "sv03.5-001" });
    expect(error).not.toBeNull();
    const { data } = await admin.from("collection_items").select("card_id").eq("user_id", alice.id);
    expect(data?.map((r) => r.card_id)).toEqual(["sv03.5-199"]);
  });

  it("cannot delete another user's items", async () => {
    await bob.db.from("collection_items").delete().eq("user_id", alice.id);
    await bob.db.from("wishlist_items").delete().eq("card_id", "sv03.5-006");
    const collection = await admin.from("collection_items").select("card_id").eq("user_id", alice.id);
    const wishlist = await admin.from("wishlist_items").select("card_id").eq("user_id", alice.id);
    expect(collection.data).toHaveLength(1);
    expect(wishlist.data).toHaveLength(1);
  });

  it("stores rows under the signed-in user regardless of client input", async () => {
    const { data, error } = await bob.db
      .from("wishlist_items")
      .insert({ card_id: "sv03.5-004" })
      .select("user_id");
    expect(error).toBeNull();
    expect(data?.[0].user_id).toBe(bob.id);
  });

  it("removes a card from the wishlist when it is collected", async () => {
    await bob.db.from("collection_items").insert({ card_id: "sv03.5-004" });
    const { data } = await bob.db.from("wishlist_items").select("card_id").eq("card_id", "sv03.5-004");
    expect(data).toEqual([]);
  });
});

describe("profile isolation", () => {
  it("creates a profile for each new user", async () => {
    const { data } = await alice.db.from("profiles").select("user_id");
    expect(data).toEqual([{ user_id: alice.id }]);
  });

  it("cannot read or change another user's profile", async () => {
    const read = await bob.db.from("profiles").select("user_id").eq("user_id", alice.id);
    expect(read.data).toEqual([]);
    await bob.db.from("profiles").update({ display_name: "hacked" }).eq("user_id", alice.id);
    const { data } = await admin.from("profiles").select("display_name").eq("user_id", alice.id).single();
    expect(data?.display_name).toBeNull();
  });
});

describe("catalog stays read-only for users", () => {
  it("rejects card edits from a signed-in user", async () => {
    await alice.db.from("cards").update({ name_en: "hacked" }).eq("id", "sv03.5-199");
    const { data } = await anon.from("cards").select("name_en").eq("id", "sv03.5-199").single();
    expect(data?.name_en).toBe("Charizard ex");
  });
});

describe("account deletion", () => {
  it("removes all of the user's data", async () => {
    const temp = await createTestUser();
    await temp.db.from("collection_items").insert({ card_id: "sv03.5-001" });
    await temp.db.from("wishlist_items").insert({ card_id: "sv03.5-002" });
    await admin.auth.admin.deleteUser(temp.id);
    const [profile, collection, wishlist] = await Promise.all([
      admin.from("profiles").select("user_id").eq("user_id", temp.id),
      admin.from("collection_items").select("card_id").eq("user_id", temp.id),
      admin.from("wishlist_items").select("card_id").eq("user_id", temp.id),
    ]);
    expect([profile.data, collection.data, wishlist.data]).toEqual([[], [], []]);
  });
});
