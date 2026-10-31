-- Theme and tag pages: with tens of thousands of approved AI tags, the PostgREST inner-join
-- query (cards -> card_tags -> tags, sorted) exceeded the statement timeout. These functions
-- pick the cards through the approved-tag index first, then sort only the matches.

create or replace function public.tagged_cards(tag_slugs text[], max_cards int)
returns setof public.cards
language sql
stable
set search_path = ''
as $$
  select c.*
  from public.cards c
  where c.has_image
    and c.id in (
      select ct.card_id
      from public.card_tags ct
      join public.tags t on t.id = ct.tag_id
      where ct.status = 'approved' and t.slug = any(tag_slugs)
    )
  order by c.source_updated_at desc nulls last, c.id
  limit least(max_cards, 1000);
$$;

-- Approved-card count per tag (a plain select of card_tags is capped at the API's row limit).
create or replace function public.tag_counts()
returns table (tag_id bigint, count bigint)
language sql
stable
set search_path = ''
as $$
  select ct.tag_id, count(*)
  from public.card_tags ct
  where ct.status = 'approved'
  group by ct.tag_id;
$$;

grant execute on function public.tagged_cards(text[], int) to anon, authenticated;
grant execute on function public.tag_counts() to anon, authenticated;
