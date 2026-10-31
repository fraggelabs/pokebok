"use client";

import { useEffect, useState } from "react";
import type { CardSummary } from "@/lib/catalog/queries";
import { createClient } from "@/lib/supabase/client";
import { FeatureCarousel, SectionHeader } from "./sections";

/**
 * "Cards you might like" for signed-in users. The homepage stays static; recommendations are
 * computed per user by the recommend_cards() database function (RLS-scoped) in the browser.
 * Renders nothing for visitors and for users without collection or wishlist data yet.
 */
export function Recommendations() {
  const [cards, setCards] = useState<CardSummary[] | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;
    (async () => {
      const { data: claims } = await supabase.auth.getClaims();
      if (!claims?.claims) return;
      const { data: picks } = await supabase.rpc("recommend_cards", { max_results: 16 });
      if (!picks?.length || cancelled) return;
      const ids = picks.map((p) => p.card_id);
      const { data } = await supabase
        .from("cards")
        .select("id, set_id, local_id, name_en, name_ja, name_source, effect_profile, card_images(base_url)")
        .in("id", ids);
      if (!data || cancelled) return;
      const byId = new Map(data.map((c) => [c.id, c]));
      setCards(
        ids
          .map((id) => byId.get(id))
          .filter((c): c is NonNullable<typeof c> => !!c)
          .map((c) => ({
            id: c.id,
            setId: c.set_id,
            localId: c.local_id,
            nameEn: c.name_en,
            nameJa: c.name_ja,
            nameSource: c.name_source,
            imageBaseUrl: c.card_images?.[0]?.base_url ?? null,
            effectProfile: c.effect_profile,
          })),
      );
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!cards?.length) return null;
  return (
    <section aria-label="Cards you might like">
      <SectionHeader
        eyebrow="For you"
        title="Cards you might like"
        href="/collection"
        linkLabel="Your collection"
      >
        Based on the illustrators, Pokémon and artwork themes in your collection and wishlist.
      </SectionHeader>
      <FeatureCarousel cards={cards} label="Recommended cards" />
    </section>
  );
}
