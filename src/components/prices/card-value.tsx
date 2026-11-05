"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { DEFAULT_CURRENCY, formatValue, isCurrency, type Currency, type Rates } from "@/lib/prices/values";

type Settings = { currency: Currency; rates: Rates };

// Loaded once and shared by every value on the page; kept for a minute, so a currency changed on
// the account page shows up on the next pages.
let cached: { at: number; settings: Promise<Settings> } | null = null;

/** The viewer's currency (from their profile; euros for visitors) and today's exchange rates. */
export function loadValueSettings(): Promise<Settings> {
  if (cached && Date.now() - cached.at < 60_000) return cached.settings;
  const settings = (async () => {
    const supabase = createClient();
    const [{ data: claims }, { data: rates }] = await Promise.all([
      supabase.auth.getClaims(),
      supabase.from("exchange_rates").select("currency, per_eur"),
    ]);
    let currency: Currency = DEFAULT_CURRENCY;
    if (claims?.claims) {
      const { data } = await supabase.from("profiles").select("currency").maybeSingle();
      if (isCurrency(data?.currency)) currency = data.currency;
    }
    return {
      currency,
      rates: Object.fromEntries((rates ?? []).map((r) => [r.currency, Number(r.per_eur)])) as Rates,
    };
  })();
  cached = { at: Date.now(), settings };
  return settings;
}

const dateFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });

/**
 * A card's estimated value on its page, one per finish, in the viewer's currency. The amounts are
 * held back (their space kept) until the currency is known, so a euro figure never flashes before
 * the real one.
 */
export function CardValue({
  values,
  updatedAt,
}: {
  values: { label: string; eur: number }[];
  updatedAt: string | null;
}) {
  const [settings, setSettings] = useState<Settings | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadValueSettings()
      .catch(() => ({ currency: DEFAULT_CURRENCY, rates: {} }))
      .then((s) => !cancelled && setSettings(s));
    return () => {
      cancelled = true;
    };
  }, []);

  const updated = updatedAt ? dateFormat.format(new Date(updatedAt)) : null;
  return (
    <div className="mt-6 inline-flex flex-col rounded-2xl border border-[var(--stage-edge)] bg-panel/60 px-4 py-3">
      <span className="text-xs opacity-75">Estimated value</span>
      <dl className="my-1.5 flex flex-wrap gap-x-7 gap-y-2">
        {values.map(({ label, eur }) => (
          <div key={label}>
            <dt className="text-[0.8125rem] font-semibold">{label}</dt>
            <dd
              className={`font-display text-3xl leading-tight font-extrabold tracking-tight transition-opacity ${settings ? "" : "opacity-0"}`}
            >
              {formatValue(eur, settings?.currency ?? DEFAULT_CURRENCY, settings?.rates ?? {})}
            </dd>
          </div>
        ))}
      </dl>
      <span className="text-xs opacity-75">
        Cardmarket price trend, mostly Near Mint sales{updated ? `, ${updated}` : ""}
      </span>
    </div>
  );
}
