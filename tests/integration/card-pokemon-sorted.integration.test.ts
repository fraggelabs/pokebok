/**
 * Each Pokémon's sorted card list (card_pokemon.sort_at and has_image, kept in step with the
 * cards by triggers) against the staging database. Changes one card, as the import would, and
 * puts it back afterwards.
 */
import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import { assertStagingUrl } from "../guard/staging-env";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
assertStagingUrl(url); // staging only (see tests/guard/staging-env.ts)
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** A Pikachu card with an image (any of them; its own values are restored). */
async function sampleCard() {
  const { data, error } = await admin
    .from("cards")
    .select("id, source_updated_at, has_image, card_pokemon!inner(dex_id)")
    .eq("card_pokemon.dex_id", 25)
    .eq("has_image", true)
    .limit(1)
    .single();
  if (error) throw error;
  return data;
}

const links = async (cardId: string) =>
  (await admin.from("card_pokemon").select("dex_id, sort_at, has_image").eq("card_id", cardId)).data ?? [];

let restore: (() => Promise<void>) | null = null;
afterAll(async () => {
  await restore?.();
});

describe("each Pokémon's sorted card list", () => {
  it("matches the cards everywhere", async () => {
    // The API returns at most 1,000 rows at a time.
    const rows: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await admin
        .from("card_pokemon")
        .select("card_id, sort_at, has_image, cards(source_updated_at, has_image)")
        .order("card_id")
        .order("dex_id")
        .range(from, from + 999);
      expect(error).toBeNull();
      rows.push(...(data ?? []));
      if ((data ?? []).length < 1000) break;
    }
    const typed = rows as {
      card_id: string;
      sort_at: string | null;
      has_image: boolean;
      cards: { source_updated_at: string | null; has_image: boolean };
    }[];
    expect(typed.length).toBeGreaterThan(1000);
    const out = typed.filter(
      (r) =>
        r.has_image !== r.cards.has_image ||
        (r.sort_at && new Date(r.sort_at).getTime()) !==
          (r.cards.source_updated_at && new Date(r.cards.source_updated_at).getTime()),
    );
    expect(out.map((r) => r.card_id)).toEqual([]);
  });

  it("follows a card's date and image when they change", async () => {
    const card = await sampleCard();
    restore = async () => {
      await admin
        .from("cards")
        .update({ source_updated_at: card.source_updated_at, has_image: card.has_image })
        .eq("id", card.id);
    };
    const later = "2099-01-01T00:00:00+00:00";
    expect(
      (await admin.from("cards").update({ source_updated_at: later }).eq("id", card.id)).error,
    ).toBeNull();
    for (const link of await links(card.id))
      expect(new Date(link.sort_at!).toISOString()).toBe(new Date(later).toISOString());

    expect((await admin.from("cards").update({ has_image: false }).eq("id", card.id)).error).toBeNull();
    for (const link of await links(card.id)) expect(link.has_image).toBe(false);

    await restore();
    for (const link of await links(card.id)) {
      expect(link.has_image).toBe(card.has_image);
      expect(link.sort_at && new Date(link.sort_at).getTime()).toBe(
        card.source_updated_at && new Date(card.source_updated_at).getTime(),
      );
    }
  });

  it("gives a new link its card's values, as the import's replaced links get", async () => {
    const card = await sampleCard();
    expect(
      (await admin.from("card_pokemon").delete().eq("card_id", card.id).eq("dex_id", 25)).error,
    ).toBeNull();
    expect((await admin.from("card_pokemon").insert({ card_id: card.id, dex_id: 25 })).error).toBeNull();
    const [link] = (await links(card.id)).filter((l) => l.dex_id === 25);
    expect(link.has_image).toBe(true);
    expect(link.sort_at && new Date(link.sort_at).getTime()).toBe(
      card.source_updated_at && new Date(card.source_updated_at).getTime(),
    );
  });
});
