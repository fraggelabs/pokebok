-- Two-step verification (TOTP). Users who turned it on can only reach their own data from a
-- session that has passed the second step (assurance level aal2), even with a stolen password.
-- Admins must always use it: is_admin() is true only in an aal2 session.

-- Supabase keeps factors in auth.mfa_factors, which signed-in users cannot read. This helper
-- answers for the current user only, from a schema the API does not expose.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create function private.has_verified_factor()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.mfa_factors f
    where f.user_id = (select auth.uid()) and f.status = 'verified'
  );
$$;

revoke all on function private.has_verified_factor() from public, anon;
grant execute on function private.has_verified_factor() to authenticated;

-- Restrictive: applies on top of the existing "own rows" policies, for every command.
create policy "Two-step users need a verified session" on public.profiles
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2' or not (select private.has_verified_factor()))
  with check ((select auth.jwt() ->> 'aal') = 'aal2' or not (select private.has_verified_factor()));

create policy "Two-step users need a verified session" on public.collection_items
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2' or not (select private.has_verified_factor()))
  with check ((select auth.jwt() ->> 'aal') = 'aal2' or not (select private.has_verified_factor()));

create policy "Two-step users need a verified session" on public.wishlist_items
  as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2' or not (select private.has_verified_factor()))
  with check ((select auth.jwt() ->> 'aal') = 'aal2' or not (select private.has_verified_factor()));

create or replace function public.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin' and (auth.jwt() ->> 'aal') = 'aal2',
    false
  );
$$;
