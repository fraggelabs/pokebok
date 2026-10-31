-- Theme and tag pages are paged (48 cards a page): tagged_cards gains an offset, and
-- tagged_card_count gives the total for the pager. The old two-argument call keeps working.

drop function if exists public.tagged_cards(text[], int);

create function public.tagged_cards(tag_slugs text[], max_cards int, skip int default 0)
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
  limit least(max_cards, 1000)
  offset greatest(skip, 0);
$$;

-- Image-bearing cards with any of the tags (what tagged_cards pages through).
create function public.tagged_card_count(tag_slugs text[])
returns bigint
language sql
stable
set search_path = ''
as $$
  select count(*)
  from public.cards c
  where c.has_image
    and c.id in (
      select ct.card_id
      from public.card_tags ct
      join public.tags t on t.id = ct.tag_id
      where ct.status = 'approved' and t.slug = any(tag_slugs)
    );
$$;

grant execute on function public.tagged_cards(text[], int, int) to anon, authenticated;
grant execute on function public.tagged_card_count(text[]) to anon, authenticated;
