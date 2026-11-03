-- New tables and sequences get no rights for visitors by default (security audit F10, P8).
--
-- Supabase grants every new table in public to anon and authenticated (select, insert, update,
-- delete, maintain) and every new sequence (usage, select, update). Row level security limits
-- the rows, but a table created without RLS would be open to the whole internet through the API.
-- After this, a new table is closed until its migration grants what visitors need, as the
-- existing migrations already do, e.g.
--
--   grant select on public.my_table to anon, authenticated;
--   grant select, insert (col), delete on public.my_table to authenticated;
--
-- Existing tables, sequences and grants are unchanged (functions were closed earlier, in the
-- baseline migration). Tables created by supabase_admin (dashboard internals) are not affected.
--
-- Rollback (tested on staging):
--   alter default privileges for role postgres in schema public
--     grant select, insert, update, delete, maintain on tables to anon, authenticated;
--   alter default privileges for role postgres in schema public
--     grant usage, select, update on sequences to anon, authenticated;

alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
