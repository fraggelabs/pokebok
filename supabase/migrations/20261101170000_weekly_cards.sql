-- The homepage's hand of cards: a random sample of the whole catalog that stays the same for a
-- given seed (the app passes the week number), so every visitor sees the same hand all week and a
-- new one the next. Hashing the id with the seed shuffles the catalog without a stored order.

create function public.weekly_cards(seed text, max_cards int)
returns setof public.cards
language sql
stable
set search_path = ''
as $$
  select c.*
  from public.cards c
  where c.has_image
  order by md5(c.id || seed), c.id
  limit least(max_cards, 200);
$$;

grant execute on function public.weekly_cards(text, int) to anon, authenticated;
