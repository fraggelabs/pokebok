-- Public card catalog: series, sets, cards, Pokémon, illustrators, rarities, images.
-- Readable by everyone; written only by the import (secret key bypasses RLS).
-- Stable ids come from TCGdex (sets 'SV2a', cards 'SV2a-006'); names are never used as keys.

create type public.name_source as enum ('official', 'community', 'translation', 'auto', 'untranslated');
create type public.card_category as enum ('pokemon', 'trainer', 'energy');

create table public.series (
  id text primary key,
  name_ja text not null,
  name_en text not null,
  sort_order int not null,
  updated_at timestamptz not null default now()
);

create table public.sets (
  id text primary key,
  series_id text not null references public.series (id),
  name_ja text not null,
  name_en text not null,
  name_source public.name_source not null,
  release_date date,
  card_count_official int,
  card_count_total int,
  card_count_listed int not null default 0,
  card_count_with_image int not null default 0,
  logo_url text,
  symbol_url text,
  source text not null default 'tcgdex',
  updated_at timestamptz not null default now()
);
create index sets_series_idx on public.sets (series_id);
create index sets_release_idx on public.sets (release_date desc);

create table public.pokemon (
  dex_id int primary key,
  name_en text not null,
  name_ja text not null,
  name_ja_roma text,
  slug text not null unique
);

create table public.illustrators (
  id bigint generated always as identity primary key,
  name text not null unique,
  slug text not null unique,
  bio_en text
);

create table public.rarities (
  code text primary key,
  name_en text not null,
  sort_order int not null default 999,
  effect_profile text not null default 'none'
);

create table public.cards (
  id text primary key,
  set_id text not null references public.sets (id) on delete cascade,
  local_id text not null,
  sort_number int,
  name_ja text not null,
  name_en text,
  name_source public.name_source not null default 'untranslated',
  category public.card_category not null,
  rarity_code text references public.rarities (code),
  illustrator_id bigint references public.illustrators (id),
  hp int,
  types text[],
  stage text,
  suffix text,
  regulation_mark text,
  variants jsonb,
  has_image boolean not null default false,
  search_text text not null default '',
  source text not null default 'tcgdex',
  source_updated_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (set_id, local_id)
);
create index cards_set_idx on public.cards (set_id, sort_number, local_id);
create index cards_illustrator_idx on public.cards (illustrator_id);
create index cards_rarity_idx on public.cards (rarity_code);
create index cards_has_image_idx on public.cards (has_image) where has_image;

create table public.card_pokemon (
  card_id text not null references public.cards (id) on delete cascade,
  dex_id int not null references public.pokemon (dex_id),
  primary key (card_id, dex_id)
);
create index card_pokemon_dex_idx on public.card_pokemon (dex_id);

-- Only Japanese images are ever stored here. A card without a row shows a labeled placeholder.
create table public.card_images (
  card_id text not null references public.cards (id) on delete cascade,
  source text not null,
  base_url text not null,
  width int,
  height int,
  is_japanese boolean not null default true check (is_japanese),
  primary key (card_id, source)
);

create table public.import_runs (
  id bigint generated always as identity primary key,
  source text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running', 'succeeded', 'failed')),
  stats jsonb,
  error text
);

-- Row Level Security: catalog is public read-only; import_runs is private (no policies).
alter table public.series enable row level security;
alter table public.sets enable row level security;
alter table public.pokemon enable row level security;
alter table public.illustrators enable row level security;
alter table public.rarities enable row level security;
alter table public.cards enable row level security;
alter table public.card_pokemon enable row level security;
alter table public.card_images enable row level security;
alter table public.import_runs enable row level security;

create policy "Catalog is public" on public.series for select to anon, authenticated using (true);
create policy "Catalog is public" on public.sets for select to anon, authenticated using (true);
create policy "Catalog is public" on public.pokemon for select to anon, authenticated using (true);
create policy "Catalog is public" on public.illustrators for select to anon, authenticated using (true);
create policy "Catalog is public" on public.rarities for select to anon, authenticated using (true);
create policy "Catalog is public" on public.cards for select to anon, authenticated using (true);
create policy "Catalog is public" on public.card_pokemon for select to anon, authenticated using (true);
create policy "Catalog is public" on public.card_images for select to anon, authenticated using (true);

-- Defense in depth: the public roles cannot write catalog tables even if a policy is added by mistake.
revoke insert, update, delete, truncate on
  public.series, public.sets, public.pokemon, public.illustrators, public.rarities,
  public.cards, public.card_pokemon, public.card_images, public.import_runs
from anon, authenticated;
revoke select on public.import_runs from anon, authenticated;
