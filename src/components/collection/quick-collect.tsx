"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { CheckIcon, HeartIcon, PlusIcon } from "@/components/ui/icons";
import { createClient } from "@/lib/supabase/client";

/**
 * Collect or wishlist a card straight from any card tile. The pages stay static: tiles register
 * their card ids with the provider, which checks in the browser who is signed in (again whenever
 * new tiles appear, as signing in or out doesn't reload the layout) and looks up only those cards
 * (one batched query per table, scoped by Row Level Security), keeping their state for the
 * visit. Visitors who aren't signed in see no buttons.
 */

type CardState = { owned: boolean; wished: boolean };

type Store = {
  states: Record<string, CardState>;
  watch: (cardId: string) => () => void;
  toggle: (cardId: string, list: "owned" | "wished") => Promise<void>;
};

const QuickCollectContext = createContext<Store | null>(null);

const BATCH = 200;

export function QuickCollectProvider({ children }: { children: ReactNode }) {
  const [states, setStates] = useState<Record<string, CardState>>({});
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
      setStates({});
      pending.current = new Set(onScreen.current.keys());
    }
    const ids = [...pending.current];
    pending.current.clear();
    if (!sub || !ids.length) return;
    for (let i = 0; i < ids.length; i += BATCH) {
      const chunk = ids.slice(i, i + BATCH);
      const [owned, wished] = await Promise.all([
        supabase.from("collection_items").select("card_id").in("card_id", chunk),
        supabase.from("wishlist_items").select("card_id").in("card_id", chunk),
      ]);
      if (owned.error || wished.error) continue; // the buttons stay hidden for these cards
      const ownedIds = new Set(owned.data.map((r) => r.card_id));
      const wishedIds = new Set(wished.data.map((r) => r.card_id));
      setStates((prev) => {
        const next = { ...prev };
        for (const id of chunk) next[id] = { owned: ownedIds.has(id), wished: wishedIds.has(id) };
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

  const toggle = useCallback(
    async (cardId: string, list: "owned" | "wished") => {
      const current = states[cardId];
      if (!current) return;
      const active = current[list];
      const table = list === "owned" ? "collection_items" : "wishlist_items";
      const supabase = createClient();
      const { error } = active
        ? await supabase.from(table).delete().eq("card_id", cardId)
        : await supabase.from(table).insert({ card_id: cardId });
      if (error && error.code !== "23505") throw error;
      setStates((prev) => ({
        ...prev,
        // Owning a card takes it off the wishlist (the database does the same).
        [cardId]:
          list === "owned"
            ? { owned: !active, wished: active ? prev[cardId].wished : false }
            : { ...prev[cardId], wished: !active },
      }));
    },
    [states],
  );

  return (
    <QuickCollectContext.Provider value={{ states, watch, toggle }}>{children}</QuickCollectContext.Provider>
  );
}

const quickButton =
  "grid size-8 place-items-center rounded-full border transition active:scale-90 disabled:opacity-50";

/** The two small buttons beside a card tile's name: add to (or remove from) collection and wishlist. */
export function QuickCollect({ cardId, name }: { cardId: string; name: string }) {
  const store = useContext(QuickCollectContext);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const watch = store?.watch;
  useEffect(() => watch?.(cardId), [watch, cardId]);

  const state = store?.states[cardId];
  if (!store || !state) return null;

  const run = async (list: "owned" | "wished") => {
    setBusy(true);
    setFailed(false);
    try {
      await store.toggle(cardId, list);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-quick
      className="flex shrink-0 gap-1.5"
      role="group"
      aria-label={`${name}: collection and wishlist`}
    >
      {!state.owned && (
        <button
          type="button"
          disabled={busy}
          aria-pressed={state.wished}
          aria-label={state.wished ? `Remove ${name} from your wishlist` : `Add ${name} to your wishlist`}
          title={
            failed
              ? "Couldn't save. Please try again."
              : state.wished
                ? "On your wishlist"
                : "Add to wishlist"
          }
          onClick={() => run("wished")}
          className={`${quickButton} ${
            state.wished
              ? "border-rose-400/60 bg-rose-500/15 text-rose-600 dark:text-rose-300"
              : "border-border bg-surface-raised text-text-muted hover:border-rose-400/60 hover:text-rose-600 dark:hover:text-rose-300"
          }`}
        >
          <HeartIcon className={`size-4 ${state.wished ? "fill-current" : ""}`} />
        </button>
      )}
      <button
        type="button"
        disabled={busy}
        aria-pressed={state.owned}
        aria-label={state.owned ? `Remove ${name} from your collection` : `Add ${name} to your collection`}
        title={
          failed
            ? "Couldn't save. Please try again."
            : state.owned
              ? "In your collection"
              : "Add to collection"
        }
        onClick={() => run("owned")}
        className={`${quickButton} ${
          state.owned
            ? "border-[var(--cta-edge)] bg-cta text-cta-text"
            : "border-border bg-surface-raised text-text-muted hover:border-accent hover:text-accent"
        } ${failed ? "ring-2 ring-red-500" : ""}`}
      >
        {state.owned ? <CheckIcon className="size-4" /> : <PlusIcon className="size-4" />}
      </button>
    </div>
  );
}
