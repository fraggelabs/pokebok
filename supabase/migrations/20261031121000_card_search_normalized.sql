-- search_text is now stored normalized by the import (src/lib/catalog/search.ts:
-- lowercase, no Latin accents, katakana folded to hiragana). Callers pass a query normalized
-- the same way. Fuzzy (trigram) matching is only a fallback when nothing matches as text,
-- so "mew" returns Mew cards rather than everything similar to it.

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
  candidates as (
    select c.*,
           c.search_text operator(extensions.&@~) extensions.pgroonga_query_escape(query.q) as text_match,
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

grant execute on function public.search_cards(text, boolean, int) to anon, authenticated;
