-- Read-only helper views for the catalog UI. security_invoker makes them respect the
-- caller's RLS (the catalog is public anyway).

-- One cover card per set: the rarest card that has a Japanese image.
create view public.set_covers with (security_invoker = true) as
select distinct on (c.set_id)
  c.set_id,
  c.id as card_id,
  i.base_url
from public.cards c
join public.card_images i on i.card_id = c.id
left join public.rarities r on r.code = c.rarity_code
order by c.set_id, r.sort_order desc nulls last, c.sort_number;

create view public.illustrator_stats with (security_invoker = true) as
select
  il.id,
  il.name,
  il.slug,
  count(c.id)::int as card_count,
  (count(c.id) filter (where c.has_image))::int as image_count
from public.illustrators il
left join public.cards c on c.illustrator_id = il.id
group by il.id;

revoke all on public.set_covers, public.illustrator_stats from anon, authenticated;
grant select on public.set_covers, public.illustrator_stats to anon, authenticated;
