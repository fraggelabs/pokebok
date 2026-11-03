/**
 * Security regression tests against the staging project, through the public API exactly as an
 * attacker holding the publishable key (which every browser has) would use it:
 *
 *   - an inventory of every table and view the API exposes, so a new one cannot ship unreviewed;
 *   - anonymous visitors and signed-in users trying to write what only imports or admins may;
 *   - user B reading, changing, deleting or taking over user A's rows (IDOR / BOLA);
 *   - mass assignment (columns users have no grant for) and privilege escalation via metadata;
 *   - sessions after sign-out (revoked refresh tokens).
 *
 * Throwaway users are created with the secret key and deleted afterwards. See docs/security.md.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { assertStagingUrl, TEST_CAPTCHA_TOKEN } from "../guard/staging-env";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
assertStagingUrl(url); // staging only (see tests/guard/staging-env.ts)
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const secretKey = process.env.SUPABASE_SECRET_KEY!;

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, secretKey, options);
const anon = createClient(url, publishableKey, options);

/** Every table and view the API exposes, by who may read it. A new one fails the inventory test. */
const PUBLIC_READ = [
  "card_effect_overrides",
  "card_images",
  "card_pokemon",
  "card_prices",
  "card_tags",
  "cards",
  "exchange_rates",
  "homepage_sections",
  "illustrator_stats",
  "illustrators",
  "pokemon",
  "rarities",
  "series",
  "sets",
  "tags",
  "themes",
  "upcoming_releases",
];
const PRIVATE_PER_USER = ["collection_items", "my_set_progress", "profiles", "wishlist_items"];
const NO_ACCESS = ["import_runs"];
/** Tables admins edit through the site (RLS: is_admin(), which needs aal2). */
const ADMIN_WRITE = [
  "card_effect_overrides",
  "card_tags",
  "homepage_sections",
  "tags",
  "themes",
  "upcoming_releases",
];
/** A column every row of the table has (to aim deletes at all rows). */
const KEY: Record<string, string> = { card_effect_overrides: "card_id", card_tags: "card_id" };

type TestUser = { id: string; email: string; password: string; db: SupabaseClient; refreshToken: string };
const created: string[] = [];
let alice: TestUser;
let bob: TestUser;
let cards: string[];

async function createTestUser(): Promise<TestUser> {
  const email = `security-test-${randomUUID()}@example.com`;
  const password = `${randomBytes(18).toString("base64url")}Aa1!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  created.push(data.user.id);
  const db = createClient(url, publishableKey, options);
  const signedIn = await db.auth.signInWithPassword({
    email,
    password,
    options: { captchaToken: TEST_CAPTCHA_TOKEN },
  });
  if (signedIn.error) throw signedIn.error;
  return { id: data.user.id, email, password, db, refreshToken: signedIn.data.session.refresh_token };
}

beforeAll(async () => {
  const { data, error } = await anon.from("cards").select("id").order("id").limit(6);
  if (error || !data || data.length < 6)
    throw new Error("Staging needs catalog data (npm run staging:seed).");
  cards = data.map((c) => c.id);
  [alice, bob] = await Promise.all([createTestUser(), createTestUser()]);
  for (const [table, card] of [
    ["collection_items", cards[0]],
    ["wishlist_items", cards[1]],
  ] as const) {
    const { error: insertError } = await alice.db.from(table).insert({ card_id: card });
    if (insertError) throw insertError;
  }
  const named = await alice.db.from("profiles").update({ display_name: "Alice" }).eq("user_id", alice.id);
  if (named.error) throw named.error;
});

afterAll(async () => {
  await Promise.all(created.map((id) => admin.auth.admin.deleteUser(id)));
});

describe("inventory of the API surface", () => {
  it("knows every exposed table and view", async () => {
    // PostgREST describes the exposed schema; with the secret key it lists everything.
    const response = await fetch(`${url}/rest/v1/`, {
      headers: {
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
        Accept: "application/openapi+json",
      },
    });
    expect(response.ok).toBe(true);
    const spec = (await response.json()) as { paths: Record<string, unknown> };
    const exposed = Object.keys(spec.paths)
      .filter((p) => p !== "/" && !p.startsWith("/rpc/"))
      .map((p) => p.slice(1))
      .sort();
    // A failure here means a table or view was added or removed: classify it above and test it.
    expect(exposed).toEqual([...PUBLIC_READ, ...PRIVATE_PER_USER, ...NO_ACCESS].sort());
  });

  it("knows every exposed function, and who may call it", async () => {
    const response = await fetch(`${url}/rest/v1/`, {
      headers: {
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
        Accept: "application/openapi+json",
      },
    });
    const spec = (await response.json()) as { paths: Record<string, unknown> };
    const rpcs = Object.keys(spec.paths)
      .filter((p) => p.startsWith("/rpc/"))
      .map((p) => p.slice(5))
      .sort();
    expect(rpcs).toEqual(
      [
        "is_admin",
        "my_collection_value",
        "recommend_cards",
        "search_cards",
        "tag_counts",
        "tagged_card_count",
        "tagged_cards",
        "weekly_cards",
      ].sort(),
    );
  });
});

describe("anonymous visitors", () => {
  it.each(PRIVATE_PER_USER)("cannot read %s", async (table) => {
    const { data, error } = await anon.from(table).select("*").limit(1);
    expect(data ?? []).toEqual([]);
    expect(error?.code).toBe("42501"); // permission denied
  });

  it.each(NO_ACCESS)("cannot read %s", async (table) => {
    const { error } = await anon.from(table).select("*").limit(1);
    expect(error?.code).toBe("42501");
  });

  it.each(PUBLIC_READ.filter((t) => t !== "illustrator_stats"))("cannot insert into %s", async (table) => {
    const { error } = await anon.from(table).insert({});
    expect(error?.code).toBe("42501"); // no insert privilege at all
  });

  it("deletes nothing from the catalog", async () => {
    const before = await admin.from("cards").select("id", { count: "exact", head: true });
    await anon.from("cards").delete().eq("id", cards[0]);
    await anon.from("card_tags").delete().eq("card_id", cards[0]);
    const after = await admin.from("cards").select("id", { count: "exact", head: true });
    expect(after.count).toBe(before.count);
  });

  it.each(["my_collection_value", "recommend_cards"])("cannot call %s", async (fn) => {
    const { error } = await anon.rpc(fn as "my_collection_value");
    expect(error?.code).toBe("42501");
  });

  it("is never an admin", async () => {
    const { data } = await anon.rpc("is_admin");
    expect(data).toBe(false);
  });
});

describe("one user against another (IDOR / BOLA)", () => {
  it("sees only their own rows, even when asking for someone else's by id", async () => {
    for (const table of ["collection_items", "wishlist_items", "profiles"] as const) {
      const { data } = await bob.db.from(table).select("*").eq("user_id", alice.id);
      expect(data, table).toEqual([]);
    }
    const progress = await bob.db.from("my_set_progress").select("*");
    expect(progress.data).toEqual([]);
  });

  it("cannot add rows to someone else's collection or wishlist", async () => {
    for (const table of ["collection_items", "wishlist_items"] as const) {
      const insert = await bob.db.from(table).insert({ user_id: alice.id, card_id: cards[2] });
      expect(insert.error, table).not.toBeNull();
      const upsert = await bob.db.from(table).upsert({ user_id: alice.id, card_id: cards[0] });
      expect(upsert.error, table).not.toBeNull();
    }
    const { data } = await admin.from("collection_items").select("card_id").eq("user_id", alice.id);
    expect(data?.map((r) => r.card_id)).toEqual([cards[0]]);
  });

  it("cannot change or delete someone else's rows", async () => {
    await bob.db.from("collection_items").delete().eq("user_id", alice.id);
    await bob.db.from("wishlist_items").delete().eq("card_id", cards[1]);
    await bob.db.from("profiles").update({ display_name: "Bob was here" }).eq("user_id", alice.id);
    await bob.db.from("profiles").update({ currency: "SEK" }).eq("user_id", alice.id);
    const [collection, wishlist, profile] = await Promise.all([
      admin.from("collection_items").select("card_id").eq("user_id", alice.id),
      admin.from("wishlist_items").select("card_id").eq("user_id", alice.id),
      admin.from("profiles").select("display_name, currency").eq("user_id", alice.id).single(),
    ]);
    expect(collection.data).toHaveLength(1);
    expect(wishlist.data).toHaveLength(1);
    expect(profile.data).toEqual({ display_name: "Alice", currency: "EUR" });
  });

  it("cannot move their own rows to someone else", async () => {
    await bob.db.from("collection_items").insert({ card_id: cards[3] });
    const moved = await bob.db.from("collection_items").update({ user_id: alice.id }).eq("card_id", cards[3]);
    expect(moved.error).not.toBeNull(); // no update grant at all
    const { data } = await admin.from("collection_items").select("user_id").eq("card_id", cards[3]);
    expect(data).toEqual([{ user_id: bob.id }]);
  });

  it("gets only their own collection value", async () => {
    const { data, error } = await bob.db.rpc("my_collection_value");
    expect(error).toBeNull();
    const own = await admin.from("collection_items").select("card_id").eq("user_id", bob.id);
    expect(own.data?.length).toBe(1);
    // Bob owns one card (cards[3]); the value can only come from his own rows.
    const price = await admin
      .from("card_prices")
      .select("trend, avg30")
      .eq("card_id", cards[3])
      .maybeSingle();
    const expected = Number(price.data?.trend || price.data?.avg30 || 0);
    expect(Number(data?.[0]?.owned_eur ?? 0)).toBeCloseTo(expected, 2);
  });
});

describe("mass assignment", () => {
  it("cannot set columns users have no grant for", async () => {
    const profile = await bob.db
      .from("profiles")
      .update({ created_at: "2000-01-01T00:00:00Z" })
      .eq("user_id", bob.id);
    expect(profile.error?.code).toBe("42501");
    const takeover = await bob.db.from("profiles").update({ user_id: alice.id }).eq("user_id", bob.id);
    expect(takeover.error?.code).toBe("42501");
    const backdated = await bob.db
      .from("wishlist_items")
      .insert({ card_id: cards[4], added_at: "2000-01-01T00:00:00Z" });
    expect(backdated.error?.code).toBe("42501");
  });

  it("rejects values outside the allowed set", async () => {
    const currency = await bob.db.from("profiles").update({ currency: "XXX" }).eq("user_id", bob.id);
    expect(currency.error).not.toBeNull();
    const longName = await bob.db
      .from("profiles")
      .update({ display_name: "x".repeat(51) })
      .eq("user_id", bob.id);
    expect(longName.error).not.toBeNull();
  });
});

describe("privilege escalation", () => {
  it("cannot make oneself an admin through user metadata", async () => {
    const updated = await bob.db.auth.updateUser({ data: { role: "admin" } });
    expect(updated.error).toBeNull();
    await bob.db.auth.refreshSession();
    const { data: claims } = await bob.db.auth.getClaims();
    expect((claims?.claims.app_metadata as { role?: string } | undefined)?.role).toBeUndefined();
    const { data: isAdmin } = await bob.db.rpc("is_admin");
    expect(isAdmin).toBe(false);
  });

  it.each(ADMIN_WRITE)("cannot write admin table %s as a regular user", async (table) => {
    const before = await admin.from(table).select("*", { count: "exact", head: true });
    const insert = await bob.db.from(table).insert({});
    expect(insert.error).not.toBeNull();
    await bob.db
      .from(table)
      .delete()
      .not(KEY[table] ?? "id", "is", null);
    const after = await admin.from(table).select("*", { count: "exact", head: true });
    expect(after.count).toBe(before.count);
  });

  it("cannot edit catalog data or illustrator bios", async () => {
    const card = await admin.from("cards").select("name_en").eq("id", cards[0]).single();
    await bob.db.from("cards").update({ name_en: "hacked" }).eq("id", cards[0]);
    const after = await admin.from("cards").select("name_en").eq("id", cards[0]).single();
    expect(after.data?.name_en).toBe(card.data?.name_en);

    const illustrator = await admin.from("illustrators").select("id, bio_en").limit(1).single();
    await bob.db.from("illustrators").update({ bio_en: "hacked" }).eq("id", illustrator.data!.id);
    const bio = await admin.from("illustrators").select("bio_en").eq("id", illustrator.data!.id).single();
    expect(bio.data?.bio_en).toBe(illustrator.data?.bio_en);
  });

  it("an admin role without two-step verification is not enough", async () => {
    const temp = await createTestUser();
    await admin.auth.admin.updateUserById(temp.id, { app_metadata: { role: "admin" } });
    await temp.db.auth.refreshSession();
    const { data: isAdmin } = await temp.db.rpc("is_admin");
    expect(isAdmin).toBe(false); // is_admin() needs aal2
    const slug = `sec-${randomUUID().slice(0, 8)}`;
    const insert = await temp.db.from("tags").insert({ slug, name_en: "Sec" });
    expect(insert.error).not.toBeNull();
  });
});

describe("sessions", () => {
  it("a refresh token stops working after sign-out", async () => {
    const temp = await createTestUser();
    const { error } = await temp.db.auth.signOut({ scope: "global" });
    expect(error).toBeNull();
    const fresh = createClient(url, publishableKey, options);
    const reused = await fresh.auth.refreshSession({ refresh_token: temp.refreshToken });
    expect(reused.error).not.toBeNull();
  });

  it("the auth server rejects an access token after sign-out", async () => {
    const temp = await createTestUser();
    const { data: session } = await temp.db.auth.getSession();
    const token = session.session!.access_token;
    await temp.db.auth.signOut({ scope: "global" });
    const response = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: publishableKey, Authorization: `Bearer ${token}` },
    });
    expect(response.status).toBeGreaterThanOrEqual(401);

    // Measurement for finding F4 (docs/security-audit-2026-11.md): the database API checks the
    // token's signature and expiry only, so until it expires it still reads the user's own rows.
    const rest = await fetch(`${url}/rest/v1/profiles?select=user_id`, {
      headers: { apikey: publishableKey, Authorization: `Bearer ${token}` },
    });
    console.log(`F4: database API after sign-out answered HTTP ${rest.status}`);
  });

  it("a forged or tampered token is rejected", async () => {
    const { data: session } = await alice.db.auth.getSession();
    const [header, payload, signature] = session.session!.access_token.split(".");
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString());
    const forged = Buffer.from(
      JSON.stringify({ ...claims, sub: bob.id, app_metadata: { role: "admin" } }),
    ).toString("base64url");
    const response = await fetch(`${url}/rest/v1/profiles?select=user_id`, {
      headers: { apikey: publishableKey, Authorization: `Bearer ${header}.${forged}.${signature}` },
    });
    expect(response.status).toBe(401);
    const unsigned = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
    const none = await fetch(`${url}/rest/v1/profiles?select=user_id`, {
      headers: { apikey: publishableKey, Authorization: `Bearer ${unsigned}.${forged}.` },
    });
    expect(none.status).toBe(401);
  });
});
