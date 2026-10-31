"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Status = "loading" | "signed-out" | "ready";

/**
 * Collection and wishlist toggles on a card page. The page itself stays static; this reads
 * the signed-in user's state in the browser. Row Level Security limits every query to the
 * user's own rows, and user_id is filled in by the database, never sent from here.
 */
export function CollectionButtons({ cardId }: { cardId: string }) {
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
  }

  if (status === "loading") return <div className="h-11 w-56 animate-pulse rounded-full bg-surface-sunken" />;

  if (status === "signed-out") {
    return (
      <p className="text-sm text-text-muted">
        <Link
          href={`/auth/sign-in?next=${encodeURIComponent(`/cards/${cardId}`)}`}
          className="text-text underline underline-offset-4 hover:text-accent"
        >
          Sign in
        </Link>{" "}
        to add this card to your collection or wishlist.
      </p>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => toggle("collection_items", owned)}
          disabled={busy}
          aria-pressed={owned}
          className={`rounded-full px-5 py-2.5 text-sm font-medium transition disabled:opacity-60 ${
            owned
              ? "border border-accent bg-transparent text-accent"
              : "bg-accent text-accent-contrast hover:opacity-90"
          }`}
        >
          {owned ? "✓ In your collection" : "Add to collection"}
        </button>
        {!owned && (
          <button
            type="button"
            onClick={() => toggle("wishlist_items", wished)}
            disabled={busy}
            aria-pressed={wished}
            className="rounded-full border border-border-strong px-5 py-2.5 text-sm font-medium transition hover:bg-surface-sunken disabled:opacity-60"
          >
            {wished ? "♥ On your wishlist" : "Add to wishlist"}
          </button>
        )}
      </div>
      {owned && (
        <p className="mt-2 text-xs text-text-subtle">Select again to remove it from your collection.</p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
    </div>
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
