/**
 * Collection totals against the staging project: a card without a value (for example one whose
 * Cardmarket product is shared with another card, see lib/prices/cardmarket.ts) adds nothing.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, expect, it } from "vitest";
import { assertStagingUrl, TEST_CAPTCHA_TOKEN } from "../guard/staging-env";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
assertStagingUrl(url); // staging only (see tests/guard/staging-env.ts)

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, options);
const created: string[] = [];

afterAll(async () => {
  await Promise.all(created.map((id) => admin.auth.admin.deleteUser(id)));
});

it("leaves cards without a value out of the total and the priced count", async () => {
  const [priced, unpriced] = await Promise.all([
    admin.from("card_prices").select("card_id, trend").gt("trend", 0).limit(1).single(),
    admin.from("card_prices").select("card_id").is("trend", null).is("avg30", null).limit(1).single(),
  ]);
  if (priced.error || unpriced.error) throw new Error("Staging needs card values (npm run staging:seed).");

  const email = `value-test-${randomUUID()}@example.com`;
  const password = `${randomBytes(18).toString("base64url")}Aa1!`;
  const user = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (user.error) throw user.error;
  created.push(user.data.user.id);
  const db = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, options);
  const signedIn = await db.auth.signInWithPassword({
    email,
    password,
    options: { captchaToken: TEST_CAPTCHA_TOKEN },
  });
  if (signedIn.error) throw signedIn.error;

  const added = await db
    .from("collection_items")
    .insert([{ card_id: priced.data.card_id }, { card_id: unpriced.data.card_id }]);
  expect(added.error).toBeNull();

  const { data, error } = await db.rpc("my_collection_value");
  expect(error).toBeNull();
  expect(Number(data?.[0]?.owned_eur)).toBeCloseTo(Number(priced.data.trend), 2);
  expect(data?.[0]?.priced_owned).toBe(1);
});
