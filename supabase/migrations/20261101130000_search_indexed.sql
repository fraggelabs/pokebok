-- search_cards scored every card (21k English cards) on each search, taking 1.2–1.6 s, so
-- parallel searches hit the 3 s statement timeout. Text matches now come from the PGroonga index
-- and the fuzzy fallback from the trigram index (operator <<% = strict_word_similarity ≥ 0.5,
-- the same rule as before); only the hits are scored and sorted.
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
    where char_length(q) <= 100
  ),
  tagged as (
    select ct.card_id as id
    from public.card_tags ct
    join public.tags t on t.id = ct.tag_id
    cross join query
    where ct.status = 'approved' and (lower(t.name_en) = query.q or t.slug = replace(query.q, ' ', '-'))
  ),
  text_hits as (
    select c.id
    from public.cards c, query
    where c.search_text operator(extensions.&@~) extensions.pgroonga_query_escape(query.q)
    union
    select id from tagged
  ),
  fuzzy_hits as (
    select c.id, extensions.strict_word_similarity(query.q, lower(c.name_en)) as similarity
    from public.cards c, query
    where not exists (select 1 from text_hits)
      and query.q operator(extensions.<<%) lower(c.name_en)
  ),
  hits as (
    select id, true as text_match, 0::real as similarity from text_hits
    union all
    select id, false, similarity from fuzzy_hits
  )
  select c.*
  from hits h
  join public.cards c on c.id = h.id
  join public.sets s on s.id = c.set_id
  where not with_images_only or c.has_image
  order by h.text_match desc, h.similarity desc, c.has_image desc, s.release_date desc nulls last, c.sort_number
  limit least(greatest(max_results, 1), 200);
$$;
