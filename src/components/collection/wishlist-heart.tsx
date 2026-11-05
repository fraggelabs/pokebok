"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { HeartIcon } from "@/components/ui/icons";
import { createClient } from "@/lib/supabase/client";

/**
 * A small heart on the tile of a card on the user's wishlist. It only shows the state: adding and
 * removing happen on the card's own page, so a slip on a tile can't change anything.
 *
 * The pages stay static: tiles register their card ids with the provider, which checks in the
 * browser who is signed in (again whenever new tiles appear, as signing in or out doesn't reload
 * the layout) and looks up only those cards (one batched query, scoped by Row Level Security).
 * Tiles that come back on screen are looked up again, so a change on a card's page shows at once.
 */

type Store = {
  wished: ReadonlySet<string>;
  watch: (cardId: string) => () => void;
};

const WishlistContext = createContext<Store | null>(null);

const BATCH = 200;

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [wished, setWished] = useState<ReadonlySet<string>>(new Set());
  // Cards on screen (a count per id: a card can appear in two rows), and those not looked up yet.
  const onScreen = useRef(new Map<string, number>());
  const pending = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const user = useRef<string | null>(null);

  const lookUp = useCallback(async () => {
    timer.current = null;
    const supabase = createClient();
    const { data } = await supabase.auth.getClaims();
    const sub = data?.claims?.sub ?? null;
    if (sub !== user.current) {
      // Signed in, out or as someone else: start over for every card on screen.
      user.current = sub;
      setWished(new Set());
      pending.current = new Set(onScreen.current.keys());
    }
    const ids = [...pending.current];
    pending.current.clear();
    if (!sub || !ids.length) return;
    for (let i = 0; i < ids.length; i += BATCH) {
      const chunk = ids.slice(i, i + BATCH);
      const { data: rows, error } = await supabase
        .from("wishlist_items")
        .select("card_id")
        .in("card_id", chunk);
      if (error) continue; // these cards simply show no heart
      setWished((prev) => {
        const next = new Set(prev);
        for (const id of chunk) next.delete(id);
        for (const row of rows) next.add(row.card_id);
        return next;
      });
    }
  }, []);

  const watch = useCallback(
    (cardId: string) => {
      const count = onScreen.current.get(cardId) ?? 0;
      onScreen.current.set(cardId, count + 1);
      if (count === 0) pending.current.add(cardId);
      // New tiles (a new page) are also when to check who is signed in.
      timer.current ??= setTimeout(lookUp, 30);
      return () => {
        const left = (onScreen.current.get(cardId) ?? 1) - 1;
        if (left > 0) onScreen.current.set(cardId, left);
        else onScreen.current.delete(cardId);
      };
    },
    [lookUp],
  );

  return <WishlistContext.Provider value={{ wished, watch }}>{children}</WishlistContext.Provider>;
}

export function WishlistHeart({ cardId }: { cardId: string }) {
  const store = useContext(WishlistContext);
  const watch = store?.watch;
  useEffect(() => watch?.(cardId), [watch, cardId]);

  if (!store?.wished.has(cardId)) return null;
  return (
    <span role="img" aria-label="On your wishlist" title="On your wishlist" className="shrink-0">
      <HeartIcon className="size-4 fill-current text-rose-600 dark:text-rose-300" aria-hidden />
    </span>
  );
}
