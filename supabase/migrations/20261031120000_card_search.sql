-- Card search: PGroonga full-text over English + Japanese names, set names, numbers and
-- illustrators (kana-insensitive), plus trigram similarity for English typos ("charzard").

create index cards_search_pgroonga_idx on public.cards
  using pgroonga (search_text)
  with (normalizers = 'NormalizerNFKC150("unify_kana", true, "unify_hyphen", true, "unify_prolonged_sound_mark", true)');

create index cards_name_en_trgm_idx on public.cards using gin (lower(name_en) extensions.gin_trgm_ops);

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
    select nullif(trim(q), '') as raw,
           lower(trim(q)) as lowered
  ),
  matches as (
    select c.*,
           c.search_text operator(extensions.&@~) extensions.pgroonga_query_escape(query.raw) as text_match,
           extensions.word_similarity(query.lowered, lower(coalesce(c.name_en, ''))) as similarity
    from public.cards c, query
    where query.raw is not null
      and char_length(query.raw) <= 100
      and (not with_images_only or c.has_image)
  )
  select m.id, m.set_id, m.local_id, m.sort_number, m.name_ja, m.name_en, m.name_source, m.category,
         m.rarity_code, m.illustrator_id, m.hp, m.types, m.stage, m.suffix, m.regulation_mark, m.variants,
         m.has_image, m.search_text, m.source, m.source_updated_at, m.updated_at
  from matches m
  join public.sets s on s.id = m.set_id
  where m.text_match or m.similarity >= 0.6
  order by m.text_match desc, m.similarity desc, m.has_image desc, s.release_date desc nulls last, m.sort_number
  limit least(greatest(max_results, 1), 200);
$$;

grant execute on function public.search_cards(text, boolean, int) to anon, authenticated;
