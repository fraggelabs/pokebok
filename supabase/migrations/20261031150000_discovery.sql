-- Discovery: artwork tags, curated themes, modular homepage sections and recommendations.
-- Tags describe what an illustration depicts (rain, night, flowers…), stored independently of TCGdex.
-- Only approved tags are public and used by themes, search and recommendations; AI suggestions
-- wait as "pending" until an admin reviews them.

-- Admins are users whose app_metadata.role is 'admin' (set with the secret key; users cannot change it).
create function public.is_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

create table public.tags (
  id bigint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en text not null check (char_length(name_en) between 1 and 40),
  description text check (char_length(description) <= 300),
  created_at timestamptz not null default now()
);

create table public.card_tags (
  card_id text not null references public.cards (id) on delete cascade,
  tag_id bigint not null references public.tags (id) on delete cascade,
  source text not null check (source in ('manual', 'ai')),
  status text not null default 'pending' check (status in ('approved', 'pending', 'rejected')),
  confidence real check (confidence between 0 and 1),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  primary key (card_id, tag_id)
);
create index card_tags_tag_idx on public.card_tags (tag_id) where status = 'approved';
create index card_tags_pending_idx on public.card_tags (created_at) where status = 'pending';

create table public.themes (
  id bigint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 60),
  description text check (char_length(description) <= 300),
  tag_slugs text[] not null default '{}',
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.homepage_sections (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('weekly_theme', 'featured_illustrator', 'latest_releases', 'recommendations')),
  position int not null default 0,
  active boolean not null default true,
  config jsonb not null default '{}'
);

alter table public.tags enable row level security;
alter table public.card_tags enable row level security;
alter table public.themes enable row level security;
alter table public.homepage_sections enable row level security;

create policy "Tags are public" on public.tags for select to anon, authenticated using (true);
create policy "Admins manage tags" on public.tags for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Approved card tags are public" on public.card_tags for select to anon, authenticated
  using (status = 'approved' or (select public.is_admin()));
create policy "Admins manage card tags" on public.card_tags for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Active themes are public" on public.themes for select to anon, authenticated
  using (active or (select public.is_admin()));
create policy "Admins manage themes" on public.themes for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Active sections are public" on public.homepage_sections for select to anon, authenticated
  using (active or (select public.is_admin()));
create policy "Admins manage sections" on public.homepage_sections for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Illustrator introductions are written by admins.
create policy "Admins edit illustrator bios" on public.illustrators for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
grant update (bio_en) on public.illustrators to authenticated;

revoke insert, update, delete, truncate on public.tags, public.card_tags, public.themes, public.homepage_sections from anon;
grant select on public.tags, public.card_tags, public.themes, public.homepage_sections to anon, authenticated;
grant insert, update, delete on public.tags, public.card_tags, public.themes, public.homepage_sections to authenticated;

-- ---------- Recommendations ----------
-- Scores unowned cards with images by overlap with the user's collection (weight 2) and
-- wishlist (weight 1): same illustrator ×3, same Pokémon ×2, shared approved tag ×1.
-- At most 3 cards per set keep the list varied. Reads the caller's own rows through RLS.
create function public.recommend_cards(max_results int default 12)
returns table (card_id text, score int)
language sql
stable
security invoker
set search_path = ''
as $$
  with mine as (
    select ci.card_id, 2 as w from public.collection_items ci
    union all
    select wi.card_id, 1 from public.wishlist_items wi
  ),
  pref_illustrator as (
    select c.illustrator_id, sum(m.w) as w
    from mine m join public.cards c on c.id = m.card_id
    where c.illustrator_id is not null group by 1
  ),
  pref_pokemon as (
    select cp.dex_id, sum(m.w) as w
    from mine m join public.card_pokemon cp on cp.card_id = m.card_id group by 1
  ),
  pref_tag as (
    select ct.tag_id, sum(m.w) as w
    from mine m join public.card_tags ct on ct.card_id = m.card_id and ct.status = 'approved' group by 1
  ),
  candidates as (
    select c.id from public.cards c join pref_illustrator p on p.illustrator_id = c.illustrator_id
    union
    select cp.card_id from public.card_pokemon cp join pref_pokemon p on p.dex_id = cp.dex_id
    union
    select ct.card_id from public.card_tags ct join pref_tag p on p.tag_id = ct.tag_id where ct.status = 'approved'
  ),
  scored as (
    select c.id, c.set_id,
      coalesce((select 3 * p.w from pref_illustrator p where p.illustrator_id = c.illustrator_id), 0)
      + coalesce((select 2 * sum(p.w) from public.card_pokemon cp join pref_pokemon p on p.dex_id = cp.dex_id
                  where cp.card_id = c.id), 0)
      + coalesce((select sum(p.w) from public.card_tags ct join pref_tag p on p.tag_id = ct.tag_id
                  where ct.card_id = c.id and ct.status = 'approved'), 0) as score
    from candidates k
    join public.cards c on c.id = k.id
    where c.has_image and not exists (select 1 from mine where mine.card_id = c.id)
  ),
  ranked as (
    select id, score, row_number() over (partition by set_id order by score desc, id) as per_set
    from scored where score > 0
  )
  select id, score::int from ranked where per_set <= 3
  order by score desc, id
  limit least(greatest(max_results, 1), 48);
$$;

revoke execute on function public.recommend_cards(int) from public, anon;
grant execute on function public.recommend_cards(int) to authenticated;

-- ---------- Search also matches approved tags ("rain", "night") ----------
create or replace function public.search_cards(
  q text,
  with_images_only boolean default false,
  max_results int default 60
)
returns setof public.cards
language sql
stable
security invoker
set search_path = ''
as $$
  with query as (
    select nullif(lower(trim(q)), '') as q
  ),
  tagged as (
    select ct.card_id
    from public.card_tags ct
    join public.tags t on t.id = ct.tag_id
    cross join query
    where ct.status = 'approved' and (lower(t.name_en) = query.q or t.slug = replace(query.q, ' ', '-'))
  ),
  candidates as (
    select c.*,
           (c.search_text operator(extensions.&@~) extensions.pgroonga_query_escape(query.q)
             or exists (select 1 from tagged where tagged.card_id = c.id)) as text_match,
           extensions.word_similarity(query.q, lower(coalesce(c.name_en, ''))) as similarity
    from public.cards c, query
    where query.q is not null
      and char_length(query.q) <= 100
      and (not with_images_only or c.has_image)
  ),
  has_text_match as (
    select exists (select 1 from candidates where text_match) as any
  )
  select m.id, m.set_id, m.local_id, m.sort_number, m.name_ja, m.name_en, m.name_source, m.category,
         m.rarity_code, m.illustrator_id, m.hp, m.types, m.stage, m.suffix, m.regulation_mark, m.variants,
         m.has_image, m.search_text, m.source, m.source_updated_at, m.updated_at
  from candidates m
  cross join has_text_match h
  join public.sets s on s.id = m.set_id
  where m.text_match or (not h.any and m.similarity >= 0.5)
  order by m.text_match desc, m.similarity desc, m.has_image desc, s.release_date desc nulls last, m.sort_number
  limit least(greatest(max_results, 1), 200);
$$;

-- ---------- Seed: tag vocabulary, first themes, default homepage ----------
insert into public.tags (slug, name_en, description) values
  ('rain', 'Rain', 'Rain, puddles, umbrellas or wet streets.'),
  ('ocean', 'Ocean', 'The open sea, waves or the coast.'),
  ('underwater', 'Underwater', 'Scenes below the water surface.'),
  ('beach', 'Beach', 'Sand, shorelines and beach life.'),
  ('sunset', 'Sunset', 'Sunsets, sunrises and golden-hour light.'),
  ('night', 'Night', 'Night-time scenes.'),
  ('stars', 'Stars', 'Starry skies, galaxies and space.'),
  ('sky', 'Sky', 'Flying high, clouds and wide skies.'),
  ('forest', 'Forest', 'Woods, jungles and trees.'),
  ('flowers', 'Flowers', 'Flowers, blossoms and gardens.'),
  ('autumn', 'Autumn', 'Fall colors and falling leaves.'),
  ('winter', 'Winter', 'Snow, ice and cold landscapes.'),
  ('mountains', 'Mountains', 'Mountains, cliffs and volcanoes.'),
  ('city', 'City', 'Streets, buildings and town life.'),
  ('cozy', 'Cozy', 'Warm, peaceful and comfortable scenes.'),
  ('food', 'Food', 'Food, snacks and meals.'),
  ('multiple-pokemon', 'Multiple Pokémon', 'More than one Pokémon in the scene.');

insert into public.themes (slug, title, description, tag_slugs, sort_order) values
  ('rainy-days', 'Rainy Days', 'Rain, puddles and grey skies — Pokémon who love the wet weather.', '{rain}', 10),
  ('under-the-stars', 'Under the Stars', 'Night skies, starlight and quiet moonlit scenes.', '{stars,night}', 20),
  ('cozy-pokemon', 'Cozy Pokémon', 'Warm, peaceful moments to slow down with.', '{cozy}', 30),
  ('ocean-life', 'Ocean Life', 'Waves, beaches and life beneath the surface.', '{ocean,underwater,beach}', 40),
  ('in-bloom', 'In Bloom', 'Flowers, blossoms and gardens in full color.', '{flowers}', 50),
  ('winter-wonderland', 'Winter Wonderland', 'Snowfall, ice and crisp winter light.', '{winter}', 60);

insert into public.homepage_sections (kind, position, config) values
  ('weekly_theme', 10, '{}'),
  ('recommendations', 20, '{}'),
  ('featured_illustrator', 30, '{"minCards": 8}'),
  ('latest_releases', 40, '{"limit": 16}');
