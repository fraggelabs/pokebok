-- Private user data: profile, owned cards and wishlist.
-- Every row belongs to exactly one auth user; RLS restricts all access to that user.
-- user_id defaults to auth.uid() so clients never send their own id, and WITH CHECK rejects
-- any attempt to write a row for someone else. Deleting the auth user cascades to all rows.

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.collection_items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id text not null references public.cards (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (user_id, card_id)
);
create index collection_items_card_idx on public.collection_items (card_id);

create table public.wishlist_items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id text not null references public.cards (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (user_id, card_id)
);
create index wishlist_items_card_idx on public.wishlist_items (card_id);

alter table public.profiles enable row level security;
alter table public.collection_items enable row level security;
alter table public.wishlist_items enable row level security;

-- (select auth.uid()) is evaluated once per statement instead of per row.
create policy "Users read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users update own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Users read own collection" on public.collection_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users add to own collection" on public.collection_items
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users remove from own collection" on public.collection_items
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Users read own wishlist" on public.wishlist_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users add to own wishlist" on public.wishlist_items
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users remove from own wishlist" on public.wishlist_items
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Anonymous visitors have no access at all; signed-in users only what the policies allow.
revoke all on public.profiles, public.collection_items, public.wishlist_items from anon;
revoke all on public.profiles, public.collection_items, public.wishlist_items from authenticated;
grant select, update (display_name, updated_at) on public.profiles to authenticated;
grant select, insert (card_id), delete on public.collection_items to authenticated;
grant select, insert (card_id), delete on public.wishlist_items to authenticated;

-- Owning a card removes it from the wishlist (a wishlist is for cards you don't have yet).
create function public.remove_owned_from_wishlist()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.wishlist_items where user_id = new.user_id and card_id = new.card_id;
  return new;
end;
$$;

create trigger collection_items_clear_wishlist
  after insert on public.collection_items
  for each row execute function public.remove_owned_from_wishlist();

-- Create an empty profile for every new account.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Collection progress per set for the signed-in user (RLS applies through security_invoker).
create view public.my_set_progress with (security_invoker = true) as
select c.set_id, count(*)::int as owned
from public.collection_items ci
join public.cards c on c.id = ci.card_id
group by c.set_id;

revoke all on public.my_set_progress from anon, authenticated;
grant select on public.my_set_progress to authenticated;
