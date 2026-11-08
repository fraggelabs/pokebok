"use client";

import { useEffect, useState } from "react";
import type { CardSummary } from "@/lib/catalog/queries";
import { createClient } from "@/lib/supabase/client";
import { ButtonLink } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { ROW_BLEED } from "@/components/ui/scroll-row";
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

/** What the section shows: placeholders while loading, an invitation, or the picks. */
type View = "loading" | "signed-out" | "nothing-yet" | CardSummary[];

/**
 * "Cards you might like". The homepage stays static; recommendations are computed per user by
 * the recommend_cards() database function (RLS-scoped) in the browser. The panel is always
 * there at the same height, so nothing on the page moves when its content arrives: placeholder
 * cards while loading, then the picks, or an invitation over faded placeholders for visitors
 * (sign up) and for users with nothing in their collection or wishlist yet.
 * The last picks are remembered on this device (card ids and names only, per user), so a
 * returning user sees them at once while fresh ones load.
 */
export function Recommendations() {
  const [view, setView] = useState<View>("loading");
  const setCards = (cards: CardSummary[] | null) => setView(cards?.length ? cards : "nothing-yet");

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;
    (async () => {
      const { data: claims } = await supabase.auth.getClaims();
      if (!claims?.claims) {
        forgetAll();
        if (!cancelled) setView("signed-out");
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
      if (cancelled) return;
      // On a failed request keep the remembered picks, or stop showing placeholders.
      if (!picks?.length) return setCards(earlier);
      const ids = picks.map((p) => p.card_id);
      const { data } = await supabase
        .from("cards")
        .select(
          "id, set_id, local_id, name_en, effect_profile, stage, rarity_code, category, card_images(base_url)",
        )
        .in("id", ids);
      if (cancelled) return;
      if (!data) return setCards(earlier);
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
          stage: c.stage,
          rarityCode: c.rarity_code,
          category: c.category,
        }));
      remember(key, fresh);
      setCards(fresh);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Visitors see art of a happy collector instead of faded placeholders behind the invitation.
  const art = view === "signed-out";

  return (
    <Panel aria-labelledby="recommendations" feature>
      {art && (
        // eslint-disable-next-line @next/next/no-img-element -- our own static image
        <img
          src="/brand/recommendations.webp"
          alt=""
          decoding="async"
          // Faded with a mask (not a covering layer, see FeatureBanner), so the heading and the
          // invitation stay readable: from the top on phones, from the left on wider screens.
          className="absolute inset-0 -z-10 h-full w-full rounded-[inherit] [mask-image:linear-gradient(to_bottom,rgb(0_0_0/0.1),rgb(0_0_0/0.35)_45%,rgb(0_0_0/0.6))] object-cover sm:[mask-image:linear-gradient(to_right,transparent_5%,rgb(0_0_0/0.12)_20%,rgb(0_0_0/0.4)_34%,rgb(0_0_0/0.8)_47%,black_58%)] sm:object-left"
        />
      )}
      <div className="text-on-art">
        <SectionHeader id="recommendations" title="Cards you might like">
          Picked from the illustrators, Pokémon and themes you collect.
        </SectionHeader>
      </div>
      {Array.isArray(view) ? (
        <FeatureCarousel cards={view} label="Recommended cards" bleed="panel" />
      ) : (
        <div className="relative" aria-busy={view === "loading"}>
          <PlaceholderRow faded={view !== "loading"} hidden={art} />
          {view === "signed-out" && (
            <Invitation
              text="Create a free account and add cards to your collection or wishlist: we'll pick more you're likely to love."
              primary={{ href: "/auth/sign-up", label: "Create an account" }}
              secondary={{ href: "/auth/sign-in?next=/", label: "Sign in" }}
              beside
            />
          )}
          {view === "nothing-yet" && (
            <Invitation
              text="Add cards to your collection or wishlist, and we'll pick more you're likely to love."
              primary={{ href: "/#search", label: "Find cards" }}
              secondary={{ href: "/themes", label: "Browse themes" }}
            />
          )}
        </div>
      )}
    </Panel>
  );
}

/**
 * Card-shaped placeholders laid out exactly like FeatureCarousel (same widths, gaps, padding and
 * caption lines), so swapping in the real cards doesn't change the panel's height.
 */
function PlaceholderRow({ faded, hidden = false }: { faded: boolean; hidden?: boolean }) {
  return (
    <ul
      aria-hidden
      className={`-mt-3 flex gap-5 overflow-hidden pt-4 pb-6 sm:gap-7 ${ROW_BLEED.panel} ${
        hidden ? "invisible" : faded ? "opacity-40 blur-[1px]" : "animate-pulse"
      }`}
    >
      {Array.from({ length: 8 }, (_, i) => (
        <li key={i} className="w-40 shrink-0 sm:w-48">
          <div className="aspect-card rounded-card bg-surface-sunken shadow-card" />
          <div className="mt-2.5 px-0.5">
            <p className="text-sm font-medium">
              <span className="inline-block h-3 w-3/4 rounded bg-surface-sunken align-middle" />
            </p>
            <p className="font-mono text-[0.6875rem]">
              <span className="inline-block h-2.5 w-1/3 rounded bg-surface-sunken align-middle" />
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Invitation({
  text,
  primary,
  secondary,
  beside = false,
}: {
  text: string;
  primary: { href: string; label: string };
  secondary: { href: string; label: string };
  /** On wide screens, to the left, beside the art rather than over it. */
  beside?: boolean;
}) {
  return (
    <div
      className={`absolute inset-0 grid place-items-center px-4 pb-6 ${beside ? "sm:justify-items-start sm:px-0" : ""}`}
    >
      <div className="max-w-md rounded-3xl border border-panel-edge bg-panel/90 p-6 text-center shadow-panel backdrop-blur-sm">
        <p className="leading-relaxed text-pretty">{text}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <ButtonLink href={primary.href} variant="primary">
            {primary.label}
          </ButtonLink>
          <ButtonLink href={secondary.href} variant="secondary">
            {secondary.label}
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
