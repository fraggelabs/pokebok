-- Housekeeping from a code and security review.
--
-- 1. set_covers is unused: set pages use the logo from TCGdex (sets.logo_url) instead.
-- 2. Supabase grants every table to anon and authenticated in full by default. Row level
--    security limits rows, but TRUNCATE ignores it, and REFERENCES and TRIGGER are never needed
--    by visitors. The API does not expose them, so this is defence in depth: it takes them away
--    for existing tables and for tables created later.

drop view if exists public.set_covers;

revoke truncate, references, trigger on all tables in schema public from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke truncate, references, trigger on tables from anon, authenticated;
