"use client";

import { useEffect, useRef, useState } from "react";
import type { CardSummary } from "@/lib/catalog/queries";
import { createClient } from "@/lib/supabase/client";
import { CardGrid } from "@/components/cards/card-tile";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { ROW_BLEED } from "@/components/ui/scroll-row";
import { FeatureCarousel, SectionHeader } from "./sections";

const STORAGE_PREFIX = "pokebok:recommendations:";

/** The visitors' art, faded out softly from the heading's corner. */
const ART =
  "absolute inset-0 -z-10 h-full w-full rounded-[inherit] object-cover object-[75%_center] [mask-image:radial-gradient(60rem_26rem_at_0%_0%,transparent_32%,rgb(0_0_0/0.06)_44%,rgb(0_0_0/0.22)_56%,rgb(0_0_0/0.5)_68%,rgb(0_0_0/0.78)_80%,rgb(0_0_0/0.94)_91%,black)]";

/** The most the recommend_cards() database function returns. */
const MAX_PICKS = 48;

/** With this many picks or fewer, the row shows them all and there is nothing to expand. */
const ROW_FITS = 6;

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
 * "Show all" turns the row into a grid of every pick in the same panel (no separate page: the
 * picks are personal and loaded here), and "Show fewer" folds it back.
 */
export function Recommendations() {
  const [view, setView] = useState<View>("loading");
  const [expanded, setExpanded] = useState(false);
  const heading = useRef<HTMLDivElement>(null);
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

      const { data: picks } = await supabase.rpc("recommend_cards", { max_results: MAX_PICKS });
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
  const pickCount = Array.isArray(view) ? view.length : 0;
  const canExpand = pickCount > ROW_FITS;
  const toggle = () => {
    // Folding back from a long grid: return to the panel's heading rather than leave the reader
    // far below it.
    if (expanded) heading.current?.scrollIntoView({ block: "nearest" });
    setExpanded(!expanded);
  };
  const toggleButton = (
    <button
      type="button"
      onClick={toggle}
      aria-expanded={expanded}
      aria-controls="recommended-cards"
      className={buttonClasses("secondary", "sm")}
    >
      {expanded ? "Show fewer" : `Show all ${canExpand ? pickCount : MAX_PICKS}`}
    </button>
  );
  // The heading's button keeps its place from the first paint, hidden until there is more to
  // show, so the heading doesn't reflow (and the page doesn't move) when the picks arrive.
  const headingAction = canExpand ? toggleButton : <div className="invisible">{toggleButton}</div>;

  return (
    <Panel aria-labelledby="recommendations" feature>
      {art && (
        // Faded with a mask (not a covering layer, see FeatureBanner), so the heading and the
        // invitation stay readable: softly from the top corner, the same at every width (like the
        // page tops), with the owl to the right and below. A night version for the dark theme; a
        // hidden lazy image is never fetched.
        <>
          {/* eslint-disable @next/next/no-img-element -- our own static images */}
          <img
            src="/brand/recommendations-owl.webp"
            alt=""
            loading="lazy"
            decoding="async"
            className={`${ART} dark:hidden`}
          />
          <img
            src="/brand/recommendations-owl-dark.webp"
            alt=""
            loading="lazy"
            decoding="async"
            className={`${ART} hidden dark:block`}
          />
          {/* eslint-enable @next/next/no-img-element */}
        </>
      )}
      <div ref={heading} className="scroll-mt-24 text-on-art">
        <SectionHeader id="recommendations" title="Cards you might like" action={headingAction}>
          Picked from the illustrators, Pokémon and themes you collect.
        </SectionHeader>
      </div>
      {Array.isArray(view) ? (
        <div id="recommended-cards">
          {expanded ? (
            <>
              <div className="pt-1 pb-2">
                <CardGrid cards={view} priorityCount={6} />
              </div>
              <div className="mt-8 flex justify-center">{toggleButton}</div>
            </>
          ) : (
            <FeatureCarousel cards={view} label="Recommended cards" bleed="panel" />
          )}
        </div>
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
      <div className="max-w-md rounded-corner border border-panel-edge bg-panel/90 p-6 text-center shadow-panel backdrop-blur-sm">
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
