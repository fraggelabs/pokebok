"use client";

import { useEffect, useState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { ExternalLinkIcon } from "@/components/ui/icons";
import { createClient } from "@/lib/supabase/client";
import { cardmarketUrl } from "@/lib/prices/cardmarket";
import {
  DEFAULT_CURRENCY,
  formatValue,
  isCurrency,
  shownValues,
  type Currency,
  type Rates,
} from "@/lib/prices/values";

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

async function loadPrice(cardId: string) {
  const { data } = await createClient()
    .from("card_prices")
    .select("trend, avg30, reverse_trend, reverse_avg30, source_updated_at, cardmarket_id")
    .eq("card_id", cardId)
    .maybeSingle();
  return data;
}

type Loaded = { settings: Settings; price: Awaited<ReturnType<typeof loadPrice>> };

const dateFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });

const box =
  "mt-6 inline-flex flex-col rounded-corner border border-[var(--stage-edge)] bg-panel/60 px-4 py-3";
const amount = "font-display leading-tight font-extrabold tracking-tight";
const NBSP = " ";

/**
 * A card's estimated value on its page, one per finish, in the viewer's currency, and its link to
 * Cardmarket. Card pages are cached for weeks, so these are read here in the browser: they stay as
 * fresh as the nightly price job without refreshing the cached pages. Until they are known, the
 * space is kept and nothing shows, so a euro figure never flashes before the real one.
 */
export function CardValue({
  cardId,
  standardLabel,
  reverseLabel,
}: {
  cardId: string;
  standardLabel: string;
  reverseLabel: string | null;
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadValueSettings().catch(() => ({ currency: DEFAULT_CURRENCY, rates: {} })),
      loadPrice(cardId).catch(() => null),
    ]).then(([settings, price]) => !cancelled && setLoaded({ settings, price }));
    return () => {
      cancelled = true;
    };
  }, [cardId]);

  if (!loaded) {
    return (
      <div aria-hidden="true" className="invisible">
        <div>
          <div className={box}>
            <span className="text-xs">Estimated value</span>
            <div className="my-1.5 flex flex-wrap gap-x-7 gap-y-2">
              {[standardLabel, reverseLabel].filter(Boolean).map((label) => (
                <div key={label}>
                  <div className="text-[0.8125rem] font-semibold">{label}</div>
                  <div className={`${amount} text-3xl`}>{NBSP}</div>
                </div>
              ))}
            </div>
            <span className="text-xs">{NBSP}</span>
          </div>
        </div>
        <div className="mt-3 h-8" />
      </div>
    );
  }

  const { settings, price } = loaded;
  const values = price ? shownValues(price, { standard: standardLabel, reverse: reverseLabel }) : [];
  const updated = price?.source_updated_at ? dateFormat.format(new Date(price.source_updated_at)) : null;
  const format = (eur: number) => formatValue(eur, settings.currency, settings.rates);
  return (
    <>
      {values.length > 0 && (
        <div>
          <div className={box}>
            <span className="text-xs opacity-75">Estimated value</span>
            <dl className="my-1.5 flex flex-wrap gap-x-7 gap-y-2">
              {values.map(({ label, eur, range }) => (
                <div key={label}>
                  <dt className="text-[0.8125rem] font-semibold">{label}</dt>
                  <dd className={`${amount} ${range ? "text-2xl" : "text-3xl"}`}>
                    {range ? `${format(range.low)}–${format(range.high)}` : format(eur)}
                  </dd>
                </div>
              ))}
            </dl>
            <span className="text-xs opacity-75">
              Cardmarket price trend, mostly Near Mint sales{updated ? `, ${updated}` : ""}
            </span>
            {values.some((value) => value.range) && (
              <span className="mt-1 text-xs opacity-75">
                A range means the price trend and 30-day average differ widely.
              </span>
            )}
          </div>
        </div>
      )}
      {price?.cardmarket_id && (
        <div className="mt-3">
          <a
            href={cardmarketUrl(price.cardmarket_id)}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses("secondary", "sm")}
          >
            See offers on Cardmarket
            <ExternalLinkIcon className="size-3.5" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>
      )}
    </>
  );
}
