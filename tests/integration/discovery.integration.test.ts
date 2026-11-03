/**
 * Discovery permissions and recommendations against the staging database, with throwaway users.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { totp } from "../../e2e/helpers/totp";
import { assertStagingUrl, TEST_CAPTCHA_TOKEN } from "../guard/staging-env";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
assertStagingUrl(url); // staging only (see tests/guard/staging-env.ts)
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const anon = createClient(url, publishableKey, { auth: { persistSession: false } });

type TestUser = { id: string; db: SupabaseClient };
const created: string[] = [];

async function createUser(role?: "admin"): Promise<TestUser> {
  const email = `discovery-test-${randomUUID()}@example.com`;
  const password = `${randomBytes(18).toString("base64url")}Aa1!`; // meets the Auth password rules
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: role ? { role } : {},
  });
  if (error) throw error;
  created.push(data.user.id);
  const db = createClient(url, publishableKey, { auth: { persistSession: false } });
  const { error: signInError } = await db.auth.signInWithPassword({
    email,
    password,
    options: { captchaToken: TEST_CAPTCHA_TOKEN },
  });
  if (signInError) throw signInError;
  if (role === "admin") {
    // Admins act only from a session that passed two-step verification (is_admin() needs aal2).
    const { data: factor, error: enrollError } = await db.auth.mfa.enroll({ factorType: "totp" });
    if (enrollError) throw enrollError;
    const verified = await db.auth.mfa.challengeAndVerify({
      factorId: factor.id,
      code: totp(factor.totp.secret),
    });
    if (verified.error) throw verified.error;
  }
  return { id: data.user.id, db };
}

let user: TestUser;
let adminUser: TestUser;
let testTagId: number;
const TEST_SLUG = `test-${randomUUID().slice(0, 8)}`;

beforeAll(async () => {
  [user, adminUser] = await Promise.all([createUser(), createUser("admin")]);
});

afterAll(async () => {
  await admin.from("tags").delete().eq("slug", TEST_SLUG);
  await Promise.all(created.map((id) => admin.auth.admin.deleteUser(id)));
});

describe("tags and themes are admin-only to change", () => {
  it("rejects tag, theme and section writes from a regular user", async () => {
    const tag = await user.db.from("tags").insert({ slug: TEST_SLUG, name_en: "Test" });
    const theme = await user.db.from("themes").insert({ slug: TEST_SLUG, title: "Test" });
    const section = await user.db
      .from("homepage_sections")
      .update({ active: false })
      .eq("kind", "weekly_theme")
      .select();
    expect(tag.error).not.toBeNull();
    expect(theme.error).not.toBeNull();
    expect(section.data ?? []).toEqual([]);
    const { data } = await anon
      .from("homepage_sections")
      .select("active")
      .eq("kind", "weekly_theme")
      .single();
    expect(data?.active).toBe(true);
  });

  it("rejects writes from anonymous visitors", async () => {
    const { error } = await anon
      .from("card_tags")
      .insert({ card_id: "sv03.5-199", tag_id: 1, source: "manual" });
    expect(error).not.toBeNull();
  });

  it("lets an admin create a tag and tag a card", async () => {
    const { data, error } = await adminUser.db
      .from("tags")
      .insert({ slug: TEST_SLUG, name_en: "Test tag" })
      .select("id")
      .single();
    expect(error).toBeNull();
    testTagId = data!.id;
    const link = await adminUser.db
      .from("card_tags")
      .insert({ card_id: "sv03.5-199", tag_id: testTagId, source: "ai", status: "pending" });
    expect(link.error).toBeNull();
  });

  it("hides pending tags from the public and shows them to admins", async () => {
    const publicRows = await anon.from("card_tags").select("card_id").eq("tag_id", testTagId);
    const adminRows = await adminUser.db.from("card_tags").select("card_id").eq("tag_id", testTagId);
    expect(publicRows.data).toEqual([]);
    expect(adminRows.data).toEqual([{ card_id: "sv03.5-199" }]);
  });

  it("shows tags publicly once approved", async () => {
    await adminUser.db.from("card_tags").update({ status: "approved" }).eq("tag_id", testTagId);
    const { data } = await anon.from("card_tags").select("card_id").eq("tag_id", testTagId);
    expect(data).toEqual([{ card_id: "sv03.5-199" }]);
  });

  it("does not let a user grant themselves admin", async () => {
    const { error } = await user.db.auth.updateUser({ data: { role: "admin" } });
    expect(error).toBeNull(); // user_metadata is writable…
    await user.db.auth.refreshSession();
    const tag = await user.db.from("tags").insert({ slug: `${TEST_SLUG}-x`, name_en: "x" });
    expect(tag.error).not.toBeNull(); // …but only app_metadata.role counts
  });
});

describe("recommendations", () => {
  it("is not available to anonymous visitors", async () => {
    const { error } = await anon.rpc("recommend_cards", { max_results: 5 });
    expect(error).not.toBeNull();
  });

  it("returns nothing without collection data", async () => {
    const { data, error } = await user.db.rpc("recommend_cards", { max_results: 5 });
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it("recommends unowned cards that share illustrator, Pokémon or tags", async () => {
    await user.db.from("collection_items").insert({ card_id: "sv03.5-199" }); // Charizard ex by miki kudo
    const { data, error } = await user.db.rpc("recommend_cards", { max_results: 20 });
    expect(error).toBeNull();
    const ids = (data as { card_id: string }[]).map((r) => r.card_id);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids).not.toContain("sv03.5-199");

    const { data: cards } = await anon
      .from("cards")
      .select("id, illustrator_id, has_image, card_pokemon(dex_id), card_tags(tag_id)")
      .in("id", ids);
    const { data: owned } = await anon
      .from("cards")
      .select("illustrator_id, card_tags(tag_id)")
      .eq("id", "sv03.5-199")
      .single();
    // Public reads see approved tags only, the ones recommendations use.
    const ownedTags = new Set(owned!.card_tags.map((t: { tag_id: number }) => t.tag_id));
    for (const card of cards!) {
      expect(card.has_image).toBe(true);
      const related =
        card.illustrator_id === owned!.illustrator_id ||
        card.card_pokemon.some((p: { dex_id: number }) => p.dex_id === 6) ||
        card.card_tags.some((t: { tag_id: number }) => ownedTags.has(t.tag_id));
      expect(related, card.id).toBe(true);
    }
  });

  it("keeps the list varied (at most 3 cards per set)", async () => {
    const { data } = await user.db.rpc("recommend_cards", { max_results: 48 });
    const perSet = new Map<string, number>();
    for (const { card_id } of data as { card_id: string }[]) {
      const set = card_id.split("-").slice(0, -1).join("-");
      perSet.set(set, (perSet.get(set) ?? 0) + 1);
    }
    expect(Math.max(...perSet.values())).toBeLessThanOrEqual(3);
  });
});
