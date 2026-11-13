-- A sorted list per Pokémon: each card's date and whether it has an image are copied onto its
-- Pokémon links, with an index newest first. A card page's "More <Pokémon>" row then reads the
-- top 24 rows of that Pokémon's list and stops, whatever the number of its cards. Before, the
-- query went through every card with an image, newest first, until it had found 24: for a
-- Pokémon with only a few cards that was all ~20,000 (250 ms, past the 3 s statement timeout
-- when the database was busy).
--
-- Kept in step by triggers, inside the database: a link takes its card's values when it is
-- added, and a card's links follow when its date or image changes (the import updates cards,
-- then replaces their links).
--
-- Rollback:
--   drop trigger card_pokemon_sort_from_card on public.card_pokemon;
--   drop trigger cards_sort_to_pokemon on public.cards;
--   drop function public.card_pokemon_sort_from_card();
--   drop function public.cards_sort_to_pokemon();
--   drop index public.card_pokemon_sorted_idx;
--   alter table public.card_pokemon drop column sort_at, drop column has_image;

alter table public.card_pokemon
  add column sort_at timestamptz,
  add column has_image boolean not null default false;

update public.card_pokemon cp
set sort_at = c.source_updated_at, has_image = c.has_image
from public.cards c
where c.id = cp.card_id;

create index card_pokemon_sorted_idx
  on public.card_pokemon (dex_id, sort_at desc nulls last)
  where has_image;

-- A new link takes its card's values.
create function public.card_pokemon_sort_from_card()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select c.source_updated_at, c.has_image into new.sort_at, new.has_image
  from public.cards c
  where c.id = new.card_id;
  return new;
end;
$$;

create trigger card_pokemon_sort_from_card
  before insert or update of card_id on public.card_pokemon
  for each row execute function public.card_pokemon_sort_from_card();

-- A card's links follow its date and image.
create function public.cards_sort_to_pokemon()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.card_pokemon
  set sort_at = new.source_updated_at, has_image = new.has_image
  where card_id = new.id
    and (sort_at is distinct from new.source_updated_at or has_image is distinct from new.has_image);
  return null;
end;
$$;

create trigger cards_sort_to_pokemon
  after update of source_updated_at, has_image on public.cards
  for each row
  when (old.source_updated_at is distinct from new.source_updated_at or old.has_image is distinct from new.has_image)
  execute function public.cards_sort_to_pokemon();

-- Trigger functions only; nobody calls them directly.
revoke execute on function public.card_pokemon_sort_from_card() from public, anon, authenticated;
revoke execute on function public.cards_sort_to_pokemon() from public, anon, authenticated;
