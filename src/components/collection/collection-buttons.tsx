"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { CheckIcon, HeartIcon } from "@/components/ui/icons";
import { createClient } from "@/lib/supabase/client";

type Status = "loading" | "signed-out" | "ready";

/**
 * Collection and wishlist toggles on a card page. The page itself stays static; this reads
 * the signed-in user's state in the browser. Row Level Security limits every query to the
 * user's own rows, and user_id is filled in by the database, never sent from here.
 */
export function CollectionButtons({ cardId }: { cardId: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("loading");
  const [owned, setOwned] = useState(false);
  const [wished, setWished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getClaims();
      if (cancelled) return;
      if (!data?.claims) return setStatus("signed-out");
      const [collection, wishlist] = await Promise.all([
        supabase.from("collection_items").select("card_id").eq("card_id", cardId).maybeSingle(),
        supabase.from("wishlist_items").select("card_id").eq("card_id", cardId).maybeSingle(),
      ]);
      if (cancelled) return;
      setOwned(!!collection.data);
      setWished(!!wishlist.data);
      setStatus("ready");
    })();
    return () => {
      cancelled = true;
    };
  }, [cardId]);

  async function toggle(table: "collection_items" | "wishlist_items", active: boolean) {
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error } = active
      ? await supabase.from(table).delete().eq("card_id", cardId)
      : await supabase.from(table).insert({ card_id: cardId });
    setBusy(false);
    if (error && error.code !== "23505") {
      setError("Couldn't save. Please try again.");
      return;
    }
    if (table === "collection_items") {
      setOwned(!active);
      if (!active) setWished(false); // owning a card removes it from the wishlist
    } else setWished(!active);
    // Forget the pages the browser kept, so that going back to the collection shows this change.
    router.refresh();
  }

  if (status === "loading")
    return <div className="h-11 w-56 animate-pulse rounded-corner bg-surface-sunken" />;

  if (status === "signed-out") {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link
          href={`/auth/sign-in?next=${encodeURIComponent(`/cards/${cardId}`)}`}
          className={buttonClasses("primary")}
        >
          Sign in to collect
        </Link>
        <p className="text-sm opacity-80">Keep track of the cards you own and the ones you want.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-start gap-3">
        <div className="relative">
          <button
            type="button"
            onClick={() => toggle("collection_items", owned)}
            disabled={busy}
            aria-pressed={owned}
            className={buttonClasses(owned ? "secondary" : "primary")}
          >
            {/* An icon, not a ✓ character, so it gets the button's gap like the heart does. */}
            {owned && <CheckIcon className={`size-[1.35em] stroke-[2.4] ${CHECK_NUDGE}`} />}
            {owned ? "In your collection" : "Add to collection"}
          </button>
          {owned && <RemoveHint />}
        </div>
        {!owned && (
          <div className="relative">
            <button
              type="button"
              onClick={() => toggle("wishlist_items", wished)}
              disabled={busy}
              aria-pressed={wished}
              className={buttonClasses("secondary", "md", HEART_ROOM)}
            >
              {/* The heart fills in salmon (the logo's), like the wishlist heart on the cards, so the
                  state shows at a glance; the label says it too, so colour isn't the only sign. */}
              <HeartIcon
                viewBox={HEART_CROP}
                className={`-mr-[0.15em] size-[0.88em] ${HEART_NUDGE} ${wished ? "fill-current text-brand" : ""}`}
              />
              {wished ? "On your wishlist" : "Add to wishlist"}
            </button>
            {wished && <RemoveHint />}
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Both icons sit a little low in their 24 px box, so they are raised to centre on the text's capital
 * height (measured in the button's font; a share of the icon, so it holds at any size).
 */
const HEART_NUDGE = "-translate-y-[9%]";
/**
 * The heart only fills the middle of its 24 px box, so the box is cropped to the heart (and its
 * stroke): the heart keeps its size, the button loses the empty space beside it.
 */
const HEART_CROP = "4.2 5.2 15.6 15.6";
/**
 * Less room before and after the heart, so "Add to wishlist" is as wide as "Add to collection"
 * (the heart and the text keep their size). pl- comes after the button's px- in the CSS, so it wins;
 * the gap is narrowed with a negative margin on the heart, as two gap- classes have no set order.
 */
const HEART_ROOM = "pl-[0.81em]";
const CHECK_NUDGE = "-translate-y-[7%]";

/**
 * Centred under the button it belongs to, in the room the panel already has below the buttons, so
 * it appears without pushing the page down (out of the flow, as wide as the button).
 */
function RemoveHint() {
  return (
    <p className="absolute inset-x-0 top-full mt-1.5 text-center text-xs text-text-subtle">
      Select again to remove it.
    </p>
  );
}

/** "You own 12 of 210" on set pages, for signed-in users only. */
export function SetProgress({ setId, total }: { setId: string; total: number }) {
  const [owned, setOwned] = useState<number | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getClaims();
      if (!data?.claims || cancelled) return;
      const { data: row } = await supabase
        .from("my_set_progress")
        .select("owned")
        .eq("set_id", setId)
        .maybeSingle();
      if (!cancelled) setOwned(row?.owned ?? 0);
    })();
    return () => {
      cancelled = true;
    };
  }, [setId]);

  if (owned === null || total === 0) return null;
  const percent = Math.round((owned / total) * 100);
  return (
    <div className="mt-6 max-w-sm">
      <p className="text-sm">
        You own <strong>{owned}</strong> of {total} cards
      </p>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-sunken"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Set completion"
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
