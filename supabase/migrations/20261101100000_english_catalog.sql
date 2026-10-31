-- Switch the catalog from Japanese to English cards (TCGdex /v2/en). The Japanese catalog is
-- removed, together with everything keyed by its card ids: collection and wishlist entries,
-- card tags and effect overrides. Accounts, profiles, roles, tags, themes and homepage
-- sections stay. The catalog is re-imported with `npm run import:tcgdex`.

truncate table
  public.collection_items,
  public.wishlist_items,
  public.card_tags,
  public.card_effect_overrides,
  public.card_images,
  public.card_pokemon,
  public.cards,
  public.sets,
  public.series,
  public.illustrators,
  public.pokemon,
  public.rarities,
  public.import_runs
restart identity;

-- Japanese names and their translation provenance.
alter table public.series drop column name_ja;
alter table public.sets drop column name_ja, drop column name_source;
alter table public.cards drop column name_ja, drop column name_source;
alter table public.pokemon drop column name_ja, drop column name_ja_roma;
alter table public.card_images drop column is_japanese;
drop type public.name_source;

-- English cards always have a name.
alter table public.cards alter column name_en set not null;

-- Item, Supporter, Stadium or Tool; used to tell gold secret rares from rainbow ones.
alter table public.cards add column trainer_type text check (char_length(trainer_type) <= 40);
