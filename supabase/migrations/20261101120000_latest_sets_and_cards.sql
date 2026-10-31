-- The homepage's "Latest releases" row becomes two rows: "Latest sets" and "Latest cards".
-- Both open the homepage, since new releases are the main reason to come back.
alter table public.homepage_sections drop constraint homepage_sections_kind_check;

update public.homepage_sections set kind = 'latest_cards', position = 6 where kind = 'latest_releases';

alter table public.homepage_sections add constraint homepage_sections_kind_check
  check (kind in ('weekly_theme', 'featured_illustrator', 'latest_sets', 'latest_cards', 'recommendations'));

insert into public.homepage_sections (kind, position, config)
select 'latest_sets', 4, '{"limit": 12}'::jsonb
where not exists (select 1 from public.homepage_sections where kind = 'latest_sets');
