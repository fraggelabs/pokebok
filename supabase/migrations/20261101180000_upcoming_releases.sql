-- Upcoming set releases, entered by admins when a set is announced (TCGdex usually lists a set
-- only around its release). The site shows a release until its date has passed, so nothing has to
-- be removed by hand afterwards.

create table public.upcoming_releases (
  id bigint generated always as identity primary key,
  name_en text not null check (char_length(name_en) between 1 and 80),
  release_date date not null,
  created_at timestamptz not null default now()
);

alter table public.upcoming_releases enable row level security;

create policy "Upcoming releases are public" on public.upcoming_releases for select to anon, authenticated
  using (true);
create policy "Admins manage upcoming releases" on public.upcoming_releases for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

revoke insert, update, delete, truncate on public.upcoming_releases from anon;
