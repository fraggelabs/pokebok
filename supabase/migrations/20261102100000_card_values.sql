-- Estimated card values: Cardmarket's price trend and 30-day average sale price in euros, as
-- published by TCGdex, refreshed nightly (scripts/refresh-prices.ts). Cardmarket's figures come
-- from sales in all conditions, most of them Near Mint; the site shows them as an estimate.
-- Exchange rates (euro reference rates from the European Central Bank) convert them into the
-- currency each user picks on their account page (profiles.currency).

create table public.card_prices (
  card_id text primary key references public.cards (id) on delete cascade,
  trend numeric(12, 2) check (trend >= 0),
  avg30 numeric(12, 2) check (avg30 >= 0),
  source_updated_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.exchange_rates (
  currency text primary key check (currency ~ '^[A-Z]{3}$'),
  per_eur numeric(14, 6) not null check (per_eur > 0),
  updated_at timestamptz not null default now()
);

alter table public.card_prices enable row level security;
alter table public.exchange_rates enable row level security;

create policy "Card prices are public" on public.card_prices for select to anon, authenticated using (true);
create policy "Exchange rates are public" on public.exchange_rates for select to anon, authenticated
  using (true);

-- Only the nightly job (secret key, bypasses RLS) writes.
revoke insert, update, delete on public.card_prices, public.exchange_rates from anon, authenticated;

alter table public.profiles
  add column currency text not null default 'EUR'
    check (currency in ('EUR', 'USD', 'GBP', 'SEK', 'NOK', 'DKK', 'CHF', 'PLN', 'CZK', 'CAD', 'AUD', 'JPY'));

grant update (currency) on public.profiles to authenticated;

-- The estimated value of the signed-in user's collection and wishlist, in euros. Security
-- invoker: Row Level Security limits the sums to the caller's own rows. Cards without a known
-- value count as nothing.
create function public.my_collection_value()
returns table (owned_eur numeric, wishlist_eur numeric, priced_owned integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (select coalesce(sum(coalesce(nullif(p.trend, 0), p.avg30)), 0)
       from public.collection_items ci join public.card_prices p on p.card_id = ci.card_id),
    (select coalesce(sum(coalesce(nullif(p.trend, 0), p.avg30)), 0)
       from public.wishlist_items wi join public.card_prices p on p.card_id = wi.card_id),
    (select count(*)::int
       from public.collection_items ci join public.card_prices p on p.card_id = ci.card_id
      where coalesce(nullif(p.trend, 0), p.avg30) > 0);
$$;

revoke execute on function public.my_collection_value() from public, anon;
grant execute on function public.my_collection_value() to authenticated;
