-- Baseline: search extensions used by the card catalog (Phase 3).
-- PGroonga handles Japanese full-text search; pg_trgm gives typo-tolerant English search.
create extension if not exists pgroonga with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- Remove default execute rights so new functions are not callable by anon/authenticated
-- unless a migration grants it explicitly.
alter default privileges in schema public revoke execute on functions from anon, authenticated, public;
