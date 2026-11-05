-- Cardmarket's product id for each card (the "idProduct" field TCGdex publishes), so a card page can
-- link straight to that card on Cardmarket. Filled by the nightly job (scripts/refresh-prices.ts);
-- the page shows no link while it is empty. Public like the rest of the table.
--
-- Rollback:
--   alter table public.card_prices drop column cardmarket_id;

alter table public.card_prices add column cardmarket_id integer check (cardmarket_id > 0);
