-- Holographic effect profiles per card.
-- effect_profile_auto is computed by the import from rarity, series and variants
-- (src/lib/catalog/effects.ts). Admins can override single cards in card_effect_overrides.
-- effect_profile is what the site shows: the override if there is one, else the automatic value.
-- Triggers keep it in sync, so the import never needs to know about overrides.

create domain public.effect_profile as text check (value in (
  'none', 'holo-classic', 'reverse-holo', 'holo-full', 'full-art-texture', 'illustration-rare',
  'rainbow', 'gold', 'shiny', 'cosmos', 'ace-spec'
));

alter table public.cards
  add column effect_profile_auto public.effect_profile not null default 'none',
  add column effect_profile public.effect_profile not null default 'none';

create table public.card_effect_overrides (
  card_id text primary key references public.cards (id) on delete cascade,
  effect_profile public.effect_profile not null,
  note text check (char_length(note) <= 200),
  updated_at timestamptz not null default now()
);

alter table public.card_effect_overrides enable row level security;
create policy "Effect overrides are public" on public.card_effect_overrides for select to anon, authenticated
  using (true);
create policy "Admins manage effect overrides" on public.card_effect_overrides for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
revoke insert, update, delete, truncate on public.card_effect_overrides from anon;
grant select on public.card_effect_overrides to anon, authenticated;
grant insert, update, delete on public.card_effect_overrides to authenticated;

-- Import writes (insert/update of cards): apply an existing override.
create function public.cards_apply_effect_override()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.effect_profile := coalesce(
    (select o.effect_profile from public.card_effect_overrides o where o.card_id = new.id),
    new.effect_profile_auto
  );
  return new;
end;
$$;

create trigger cards_effect_profile
  before insert or update of effect_profile_auto, effect_profile on public.cards
  for each row execute function public.cards_apply_effect_override();

-- Override changes: refresh the card. Security definer because admins have no update grant on cards;
-- it only touches effect_profile of the overridden card.
create function public.card_effect_overrides_sync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.cards c
     set effect_profile = c.effect_profile_auto
   where c.id = coalesce(new.card_id, old.card_id);
  return null;
end;
$$;
revoke execute on function public.card_effect_overrides_sync() from public, anon, authenticated;
revoke execute on function public.cards_apply_effect_override() from public, anon, authenticated;

create trigger card_effect_overrides_sync
  after insert or update or delete on public.card_effect_overrides
  for each row execute function public.card_effect_overrides_sync();

-- Double and triple rares (ex, V, VMAX, VSTAR) are full-card holos.
update public.rarities set effect_profile = 'holo-full' where code in ('double-rare', 'triple-rare');
