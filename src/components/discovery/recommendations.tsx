"use client";

import { useEffect, useState } from "react";
import type { CardSummary } from "@/lib/catalog/queries";
import { createClient } from "@/lib/supabase/client";
import { Panel } from "@/components/ui/panel";
import { FeatureCarousel, SectionHeader } from "./sections";

const STORAGE_PREFIX = "pokebok:recommendations:";

function remembered(key: string): CardSummary[] | null {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as CardSummary[]) : null;
  } catch {
    return null;
  }
}

function remember(key: string, cards: CardSummary[]) {
  try {
    localStorage.setItem(key, JSON.stringify(cards));
  } catch {
    // Storage full or blocked: the next visit simply waits for fresh picks.
  }
}

/** Forgets every user's remembered picks (on a device where nobody is signed in any more). */
function forgetAll() {
  try {
    for (const key of Object.keys(localStorage))
      if (key.startsWith(STORAGE_PREFIX)) localStorage.removeItem(key);
  } catch {
    // Nothing to forget.
  }
}

/**
 * "Cards you might like" for signed-in users. The homepage stays static; recommendations are
 * computed per user by the recommend_cards() database function (RLS-scoped) in the browser.
 * The last picks are remembered on this device (card ids and names only, per user), so a
 * returning user sees them at once while fresh ones load. The section sits last on the
 * homepage, so appearing late never pushes other content down.
 * Renders nothing for visitors and for users without collection or wishlist data yet.
 */
export function Recommendations() {
  const [cards, setCards] = useState<CardSummary[] | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;
    (async () => {
      const { data: claims } = await supabase.auth.getClaims();
      if (!claims?.claims) {
        forgetAll();
        return;
      }
      const key = STORAGE_PREFIX + claims.claims.sub;
      const earlier = remembered(key);
      if (earlier?.length && !cancelled) setCards(earlier);

      const { data: picks } = await supabase.rpc("recommend_cards", { max_results: 16 });
      if (picks && !picks.length) {
        // Nothing to recommend any more (an emptied collection): forget the old picks too.
        try {
          localStorage.removeItem(key);
        } catch {}
        if (!cancelled) setCards(null);
        return;
      }
      if (!picks?.length || cancelled) return;
      const ids = picks.map((p) => p.card_id);
      const { data } = await supabase
        .from("cards")
        .select("id, set_id, local_id, name_en, effect_profile, card_images(base_url)")
        .in("id", ids);
      if (!data || cancelled) return;
      const byId = new Map(data.map((c) => [c.id, c]));
      const fresh = ids
        .map((id) => byId.get(id))
        .filter((c): c is NonNullable<typeof c> => !!c)
        .map((c) => ({
          id: c.id,
          setId: c.set_id,
          localId: c.local_id,
          nameEn: c.name_en,
          imageBaseUrl: c.card_images?.[0]?.base_url ?? null,
          effectProfile: c.effect_profile,
        }));
      remember(key, fresh);
      setCards(fresh);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!cards?.length) return null;
  return (
    <Panel aria-label="Cards you might like">
      <SectionHeader title="Cards you might like" href="/collection" linkLabel="Your collection">
        Based on the illustrators, Pokémon and artwork themes in your collection and wishlist.
      </SectionHeader>
      <FeatureCarousel cards={cards} label="Recommended cards" bleed="panel" />
    </Panel>
  );
}
