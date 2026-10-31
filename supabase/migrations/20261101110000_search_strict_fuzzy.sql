-- Fuzzy fallback compared the query with any run of letters in a name (word_similarity), so
-- "charzard" ranked "Hard Charm" first (it spans "hard cha…"). strict_word_similarity compares
-- whole words: Charizard 0.58, Hard Charm 0.46 (below the 0.5 threshold).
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
    select c as card,
           (c.search_text operator(extensions.&@~) extensions.pgroonga_query_escape(query.q)
             or exists (select 1 from tagged where tagged.card_id = c.id)) as text_match,
           extensions.strict_word_similarity(query.q, lower(c.name_en)) as similarity
    from public.cards c, query
    where query.q is not null
      and char_length(query.q) <= 100
      and (not with_images_only or c.has_image)
  ),
  has_text_match as (
    select exists (select 1 from candidates where text_match) as any
  )
  select (m.card).*
  from candidates m
  cross join has_text_match h
  join public.sets s on s.id = (m.card).set_id
  where m.text_match or (not h.any and m.similarity >= 0.5)
  order by m.text_match desc, m.similarity desc, (m.card).has_image desc, s.release_date desc nulls last,
           (m.card).sort_number
  limit least(greatest(max_results, 1), 200);
$$;
