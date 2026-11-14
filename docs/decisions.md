# Architecture decisions

Short records of decisions and why they were made. Newest last.

## 001 — Stack: Next.js + Tailwind + Supabase (EU) + Vercel (2026-10-31)

- **Next.js 16 (App Router, TypeScript):** server rendering for fast, indexable set and card pages. Server-only code keeps secrets out of the browser.
- **Tailwind CSS v4 with CSS-variable design tokens:** both themes from one token set.
- **Supabase (Postgres, Auth, Row Level Security), EU region:** proven auth, database-enforced data isolation, PGroonga for Japanese full-text search. Plain Postgres keeps the data portable.
- **Vercel Hobby:** allowed because the project is non-commercial. Upgrade to Pro if that changes.

## 002 — Card data: TCGdex imported into our own database (2026-10-31)

TCGdex (`api.tcgdex.net/v2/ja`) lists 204 Japanese sets (1996 to 2026), with illustrator, rarity, dex number and variants.
Images are 600×825 (`high`) and 245×337 (`low`). Some sets have no images yet (verified: PMCG1, PMCG2, M3).
Data is imported and synced into our database; pages never call TCGdex at request time.
A paid source (pokemontcgapi.com) will be evaluated in Phase 3 before deciding whether to add it.
Missing Japanese images show a labeled placeholder and are **never** replaced with English card images.

## 003 — Holographic effects are our own implementation (2026-10-31)

The reference project `simeydotme/pokemon-cards-css` is GPL-3.0 and uses third-party textures with unclear terms.
We reimplement the general techniques (pointer-driven CSS custom properties, perspective transforms, blend-mode layers)
in our own code with our own textures, and copy no code or assets from it.

## 005 — Supabase project "Pokebok" in eu-west-2 (London) (2026-10-31)

The owner already had an empty project in London, and we reuse it rather than creating a second free project in Frankfurt.
The UK has an EU adequacy decision, so this is acceptable for GDPR; it is listed as a subprocessor location in the privacy policy.

- Schema changes are SQL files in `supabase/migrations/`, applied in timestamp order.
- PGroonga 3.2.5 and pg_trgm 1.6 are enabled (verified: half-width katakana normalizes, `リザードン` matches `リザードンex`).
- Three clients in `src/lib/supabase/`: `public.ts` (anonymous, cookie-free, for static catalog pages),
  `server.ts` (acting as the signed-in user) and `client.ts` (browser).
- The session-refreshing proxy runs only on personal routes (`/account`, `/collection`, `/auth`), so catalog pages stay static.
  Server Functions must verify the user with `getClaims()` themselves.

## 006 — Phase 3 catalog: TCGdex only, image-first discovery (2026-10-31)

Decided after the [data source spike](spikes/2026-10-31-data-sources.md): TCGdex is the only source for now.

- **Import** (`npm run import:tcgdex`): 202 sets, 13 156 cards, 3 882 with Japanese images. Idempotent upserts on
  TCGdex ids; TCGdex duplicates (BW3a, BW8a listed twice; repeated dex ids) are de-duplicated. Each run is logged
  in `import_runs` (private table).
- **English names:** set names for all sets in `data/set-names.tsv` (Bulbapedia translations, source-tagged).
  Pokémon card names are built from PokeAPI species names plus prefix/suffix rules; trainers, energy and special
  forms come from `data/card-names.tsv`. Names marked `official` are verified against TCGdex's English card list
  (`npm run verify:card-names`). Unknown parts are never guessed: the Japanese name is shown instead.
  Coverage: 97 % of cards with images, 77 % overall.
- **Search:** `search_cards()` RPC. Text and query are normalized the same way (`src/lib/catalog/search.ts`:
  case, Latin accents, full/half width, hiragana = katakana). PGroonga matches English, Japanese, romaji, set names,
  card numbers and illustrators; trigram similarity (≥ 0.5) is only a fallback for typos. Checked with
  `npm run check:search` (16 queries from the brief).
- **Pages** are cached with `"use cache"` + `cacheTag("catalog")`. All set pages are prerendered; card pages
  render on first visit and are then cached. Unknown ids show the not-found page with status 200 + `noindex`
  (Next.js behavior once a loading state has streamed).
- Sets without images are listed separately ("Images coming soon"); cards without an image show a labeled
  placeholder. Images from other editions are never substituted.
- **Known for Phase 6:** TCGdex rarity names do not map 1:1 to Japanese finishes (e.g. the gold UR Arceus VSTAR
  S12a 262 is "Secret Rare"), so effect profiles need per-series rules and overrides.

## 007 — Phase 4: accounts, collection and wishlist (2026-10-31)

- **Auth:** Supabase Auth, email + password (min. 10 characters) with email confirmation. Forms are Server Functions
  (work without JavaScript). Links in auth emails land on `/auth/callback` (PKCE `code` or `token_hash`). Sign-in errors
  never reveal whether an email has an account. `next` redirects only accept local paths (`safeNextPath`).
- **Private data:** `profiles`, `collection_items`, `wishlist_items`, all with RLS scoped to `auth.uid()`.
  `user_id` defaults to `auth.uid()` and clients may only write `card_id` (column grants), so a client cannot
  write rows for anyone else. Anonymous visitors have no access. Collecting a card removes it from the wishlist
  (trigger). Deleting the auth user cascades to all of the user's rows.
- **Where it runs:** card and set pages stay static; the collection buttons and set progress read the user's
  state in the browser through RLS. `/collection` and `/account` render per request.
- **GDPR:** JSON export at `/account/export`; account deletion (typed confirmation) uses the secret key server-side
  only after verifying the session. Privacy Policy and Terms are drafts that need legal review before launch.
- **Tests:** `npm run test:integration` checks data isolation with two throwaway users against the real database;
  Playwright covers sign-in, collection, wishlist, filters, export, sign-out and deletion with throwaway users.
- `createClient()` (server) calls `connection()` first, because the auth client reads the clock and Next.js must not
  prerender it.
- **Not done yet:** Google sign-in (needs Google Cloud OAuth credentials), CAPTCHA (needs a provider key), and a custom
  SMTP provider for production email. The full email-confirmation round trip has not been tested with a real inbox.

## 008 — Zero-cost operations: daily sync and encrypted backups (2026-10-31)

The owner wants a hobby site that costs only the domain. Supabase Free pauses projects after ~7 days of low
activity and has no automatic backups, so:

- **Daily sync** (`/api/cron/daily`, Vercel Cron `0 4 * * *`, allowed once a day on Hobby): compares all TCGdex sets
  with the database and imports only new or changed sets (card list or image count), up to ~1 500 cards per run;
  the rest follows the next day. Runs are logged in `import_runs` and the catalog cache is revalidated when something
  changed. Protected by `CRON_SECRET` (Vercel sends it as a Bearer token). Each run is genuine database activity, which
  also keeps the project from pausing. Name dictionary edits still need a full `npm run import:tcgdex`.
- The import is shared code in `src/lib/import/tcgdex.ts` (CLI and cron). New illustrators get slugs that never
  collide with existing ones, and existing slugs never change.
- **Backups:** `npm run backup:user-data` exports users (id, email, dates), profiles, collections and wishlists,
  encrypted with AES-256-GCM using `BACKUP_PASSPHRASE`. `.github/workflows/backup.yml` runs it weekly and keeps
  artifacts for 30 days once the code is on GitHub. Passwords cannot be exported: after a total loss, users would be
  re-created and asked to reset their password. The catalog is not backed up; it is re-importable.
- **Email:** a free tier (Resend 100/day or Brevo 300/day) is enough for auth emails; chosen at launch.

## 009 — Phase 5: artwork tags, themes, modular homepage, recommendations (2026-10-31)

- **Tags** describe what an illustration shows. They live in our own tables (`tags`, `card_tags`), independent of
  TCGdex. `card_tags.status` is `approved`, `pending` or `rejected`. Only approved tags are public and feed themes,
  tag pages, tag search and recommendations. Rejected rows are kept, so a suggestion is never re-imported.
- **AI-assisted pilot:** 183 illustration-rarity cards were tagged visually from contact sheets (121 cards,
  166 tags; high confidence approved, medium pending). See [ai-tagging.md](ai-tagging.md) for method, accuracy
  caveats and the cost of scaling (Haiku 5.5 Batch API ≈ $0.13 for all cards with images).
- **Themes** are lists of tag slugs. The weekly theme rotates every ISO week (Monday) among active themes with at
  least 5 approved cards. The featured illustrator rotates weekly among illustrators with at least N cards with images.
  Discovery data is cached for an hour (`cacheTag("discovery")`); admin actions call `updateTag`.
- **Homepage sections** (`homepage_sections`: kind, position, active, config) are rendered in order. Admins
  reorder, hide or configure them at `/admin` without code changes.
- **Recommendations:** the `recommend_cards()` SQL function (security invoker, so RLS applies) scores unowned cards
  with images: same illustrator ×3, same Pokémon ×2, shared approved tag ×1, weighted collection 2 : wishlist 1, with
  at most 3 per set. It runs in the browser for signed-in users, so the homepage stays static.
- **Admin:** `app_metadata.role = "admin"`, which only the secret key can set (`npm run set-admin -- --email=…`).
  It is checked in Server Functions (`requireAdmin`) and again by RLS (`is_admin()`). Non-admins get a 404 at
  `/admin`. Admin pages: homepage sections, themes, illustrator introductions, tag review queue, tag list,
  per-card tag editor.

## 010 — Phase 6: holographic effects (2026-10-31)

- **Our own implementation** (see 003): `src/components/cards/card-holo.tsx` + `holo.css`. The card image is never
  changed; foil, sparkle and glare are blend-mode layers on top, driven by CSS custom properties that a damped spring
  (`src/lib/holo/motion.ts`) updates on `requestAnimationFrame` only while something moves. Textures are generated
  (CSS gradients, SVG noise); no third-party assets.
- **Profiles:** none, holo-classic (foil only in the artwork window), reverse-holo (everything but the window),
  holo-full (ex/V/VMAX), full-art-texture (SR/CSR, etched lines), illustration-rare (AR/SAR/CHR, gentle foil and
  glitter), rainbow (HR), gold (UR), shiny (S/SSR), cosmos (radiant), ace-spec.
- **Which card gets which profile:** TCGdex has no foil data. `resolveEffectProfile` (`src/lib/catalog/effects.ts`)
  combines rarity, per-series rules (S-era "Secret Rare" = gold UR), the holo flag (Japanese R cards) and curated number
  ranges for unrated secret cards (`effect-ranges.ts`, read off contact sheets of 13 sets, e.g. SV4a 191–337 shiny).
  The import stores the result in `cards.effect_profile_auto`; `npm run effects:apply` recomputes it after rule changes.
- **Overrides:** admins set a finish per card at `/admin/cards/[id]` (`card_effect_overrides`, admin-only RLS). Triggers
  keep `cards.effect_profile` = override or automatic value, so the import never needs to know about overrides.
- **Interaction:** the card page plays a short sweep on open, follows the mouse, and follows horizontal finger drags
  (`touch-action: pan-y` keeps vertical scrolling native). Gallery tiles mount light layers on the first mouse hover only;
  touch never arms them. Cards printed both plain and reverse holo get a finish switch. Gyroscope tilt was left out
  (iOS needs a permission prompt for little gain).
- **Reduced motion:** a still sheen, no tilt, no sweep (also enforced in CSS).
- **Measured:** ~60 fps while dragging, on desktop and on a Pixel 7 profile with 4× CPU throttling (p95 frame 33 ms
  there); the animation loop stops when the card rests. Headless Chromium renders without a GPU, so real devices
  should do at least as well; not yet checked on a physical phone.
- `search_cards` now returns whole rows (`(m.card).*`) instead of a hand-written column list, which broke when the
  effect columns were added.

## 011 — Phase 7: security and launch readiness (2026-10-31)

- **Security headers** (`src/lib/security/headers.ts`, applied in `next.config.ts`): CSP, `nosniff`,
  `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`, HSTS in production, no `X-Powered-By`.
  The CSP follows the Next.js "without nonces" variant: nonces would force every page to render per request
  and rule out Partial Prerendering, so inline scripts stay allowed. It still limits images to the site and
  TCGdex, connections to the site and Supabase, frames and scripts from elsewhere to Cloudflare Turnstile,
  and forbids plugins, framing and foreign form targets. E2E checks that the policy blocks nothing.
- **CAPTCHA:** Cloudflare Turnstile (free) on sign-up, sign-in and password reset, passed to Supabase Auth as
  `captchaToken`. Off until `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is set and CAPTCHA is enabled in Supabase.
  Verified with Cloudflare's always-pass test key: token issued, sent, reset after a failed attempt, no CSP
  violations.
- **Dependencies:** `npm audit --omit=dev` reports 0 vulnerabilities; 16 moderate ones are in lint tooling only.
- **Accessibility:** axe (WCAG 2.1 A/AA) runs on 13 pages in both themes (`e2e/a11y.spec.ts`). Fixed: subtle and
  muted text colours raised to ≥ 4.5:1 contrast, the logo link's accessible name now matches its visible text,
  and a "Skip to content" link was added. Automated checks do not replace a screen-reader pass.
- **Search engines:** `sitemap.xml` (sets, cards with a Japanese image, illustrators, Pokémon, themes, tags),
  `robots.txt` (personal, admin, auth and API routes excluded), canonical URLs and card images as share previews.
- **Errors:** `error.tsx` and `global-error.tsx` show a retry page; server error details never reach the browser.
- **CI:** `.github/workflows/ci.yml` runs `npm run check` on every push.
- **Owner steps** (accounts, domain, SMTP, CAPTCHA keys, legal review) are in [launch.md](launch.md). The Privacy
  Policy reads the controller's contact details from `NEXT_PUBLIC_CONTACT_EMAIL` / `NEXT_PUBLIC_OPERATOR_NAME`
  and now names Vercel and Cloudflare Turnstile.

## 012 — English cards instead of Japanese (2026-10-31)

Supersedes the Japanese scope of 002 and 006, and the Japanese name and finish rules of 006 and 010.

- **Why:** only 3 882 of 13 156 Japanese cards (29 %) had an image in TCGdex, and no Japanese set released after
  June 2025 had any. English data is complete and current in TCGdex: 205 sets and 21 291 cards (TCG Pocket
  excluded), 19 669 with images (92 %), up to the September 2026 releases. The gaps are mostly Trainer Kits,
  McDonald's sets and a few subsets.
- **Rejected sources:** the Pokémon TCG API (pokemontcg.io) is deprecated (no new keys, existing keys stop on
  1 March 2027) and returned 502/500 errors in testing; Scrydex has no free tier.
- **Source:** TCGdex `/v2/en`, same importer and daily sync. The series `tcgp` (Pokémon TCG Pocket, a digital
  game) is skipped. Names, set names and series names come straight from TCGdex; the translation tables,
  `data/*.tsv`, romaji and the Japanese columns were removed (migration `20261101100000_english_catalog`).
- **Cards without an image are hidden** (set, Pokémon, illustrator and search pages); a set page says how many
  are not shown. Sets with no images are not listed. The daily sync adds images as TCGdex publishes them.
- **Holo finishes:** rarity defaults as before, extended with the English-only rarities (Holo Rare V/VMAX/VSTAR,
  LV.X, PRIME, LEGEND, Shiny Rare V/VMAX, Full Art Trainer, Mega Attack Rare). TCGdex calls both rainbow and gold
  cards "Secret Rare"; `goldSecretStart()` finds where a set's gold run begins (first gold item, tool or energy,
  or a gold reprint of a Pokémon that already had a rainbow card) and everything from there is gold.
- **Search:** same PGroonga/trigram setup; `search_text` adds the printed set code and set name with the number
  ("MEW 199", "151 199").
- **Data reset:** the Japanese catalog and everything keyed to its card ids (one test collection entry, 166
  Japanese artwork tags) were deleted. Accounts, tags, themes and homepage sections stay. Artwork tagging was
  redone for English cards (see [ai-tagging.md](ai-tagging.md)).
- **Legal texts** were revised: minimum age 13, acceptable use, liability within mandatory law, Swedish law,
  Resend named as email provider, Supabase's US parent and SCCs, breach handling. The footer now links both.

## 004 — Theme stored in a cookie, applied by an inline script (2026-10-31)

Follows the Next.js 16 guide "Preventing flash before hydration". Reading the cookie on the server would make every
page dynamic; the inline script keeps pages statically renderable and still avoids a flash. Removing the cookie
returns to the OS preference.

## 013 — Visual direction "Night foil" (2026-11-01)

- **Why:** the site read as a quiet document page (beige paper, small caps labels, plain rows). The owner asked for
  a premium, playful collector's gallery: clear rounded sections, depth, tactile buttons, a card showcase and a
  compact animated carousel, consistent in light and dark.
- **Palette:** replaced in November 2026 by bronze, lavender and salmon on a near-neutral base (decision 029). Originally: ink-indigo night (dark, `#131226`) and lavender paper (light, `#f3f1fa`); Pikachu-yellow tactile
  call to action (`--cta`); indigo links; panels and the stage have even, solid edges (`--panel-edge`,
  `--stage-edge`; a holo-spectrum rim and see-through edges were dropped, they changed colour around corners). Shadows are
  tinted indigo. Token names stay the same, so every page follows (`globals.css`).
- **Type:** Nunito for the logo and headings (`font-logo`, `font-display`, all h1/h2), Baloo 2 for whatever looks
  like a button (`font-control`: bold on buttons, semibold on menus and tags), Geist for all other text, including
  links in text and card names in lists. Chosen on real pages in November 2026, replacing Bricolage Grotesque in
  headings; thinner round fonts didn't look round at button size. No uppercase tracked labels.
- **Button size:** height 2.5 times the text size and side padding 1.25 times, set in one place (`buttonClasses`).
- **Colour washes (November 2026):** every glow starts from a corner, an edge or the thing it shines behind, at a
  fixed size (never a share of the panel: percent positions put a large blot mid-panel on phones), and fades out
  softly to nothing with one shared curve, so it looks the same on phones and wide screens and never shows where it
  stops. There is **one violet glow** (lavender since decision 029, bronze since 031), the same wherever violet appears unless stated otherwise: from the top-left
  corner, 44 × 30 rem (60 × 40 rem, starting at 70 % strength, since decision 031). The second colour is the logo red (`--brand-red`; salmon `--stage-glow` since decision 029), only on page tops. (1) Page tops
  (stages): Illustrators and account have the violet glow plus red from the opposite corner (`stage-glow`); the
  homepage stage has the violet glow and a low, wide red glow behind its hand of cards (`stage-violet`, `glow-behind`
  on the fan); the glow behind the hand fades in once the cards are dealt; the card page has only a violet glow behind the card (`glow-behind`), and the card pops with a deeper shadow that tilts with it (`--card-lift`). Less glow is better than too much; (2) featured sections,
  what the site puts forward (weekly theme, featured illustrator, recommendations, theme banners), always have
  the one shared violet wash from the top corner (`feature-wash`, `<Panel feature>`), with their art over it when
  there is some (art alone left the text side plain, so a theme banner looked unlike the others); (3) rows of like
  panels whose neighbours take turns in faint colours (series on Sets, the most prolific illustrators) use `tone`
  with the same curve (`tone-wash` from the corner, with the violet series using the one violet glow;
  `tile-wash` from the middle of a tile's top edge);
  (4) everything else is plain: lists, card rows, search results, related cards and forms. Chosen by the owner
  after panels had picked colours one by one.
- **Homepage:** one bold moment, the stage (headline, search with example searches, and a fanned hand of the
  weekly theme's showiest cards, dealt in once on load); then a highlights carousel (theme, newest set,
  illustrator; 7 s autoplay that stops on hover, focus, hidden tab, a pause button and reduced motion); then the
  database-managed sections as panels, with a weekly theme and a featured illustrator side by side when they
  follow each other.
- **Components:** `ui/button.tsx` (primary, secondary, ghost), `ui/panel.tsx`, `home/*`, and `ROW_BLEED` so rows
  run to the edge of a page or a panel.

## 014 — The collection is one page (2026-11-04)

- **Why:** the owner disliked clicking Collection and then Collection again, and having the collection and the wishlist
  feel like two separate things. Sketched together on a canvas; the owner chose a side menu with sets.
- **What:** `/collection` opens straight on the owned cards under a heading that never changes. A side menu picks
  Owned, Wishlist (`?view=wishlist`), All (`?view=all`) or a set you own cards from (`?set=<id>&show=<tab>`). A set
  opens on the owned cards; its All tab shows the whole set with the cards you don't own darkened, the owner's own
  choice and the one exception to leaving card images untouched (hovering shows them as they are).
  `/collection/album` and `/collection/wishlist` redirect here.
- **Left out on purpose:** duplicates (the database stores only whether a card is owned, and the owner doesn't want
  them), the favorite illustrator, and "Add cards" and "Open set page" buttons (they led nowhere new).
- **Phones:** nothing scrolls sideways. The sets fold away behind one button instead of a sideways row.

## 015 — Card tiles have no buttons (2026-11-05)

- **Why:** the owner doesn't want a site where you are afraid of clicking wrong. Cards are collected and wishlisted
  only on their own page; clicking a tile can only open that page.
- **What:** a tile shows a small heart beside the name when the card is on your wishlist, on every page. It is a mark,
  not a button, and replaces the wishlist outline and tag in the collection. Arrows beside the back link on a card's
  page go to the previous and next card in the set, so that going through a set stays quick.
- **Trade-off:** registering many cards takes more clicks than the tile buttons did. Accepted; tile buttons can come
  back if the arrows turn out not to be enough.

## 016 — A price per finish, and evolution links on card pages (2026-11-05)

- **Prices:** a card page names the finish of each price, in the same words as the finish switch. Cardmarket's "-holo"
  figures are its reverse holo prices. TCGdex publishes them for every card, also those without such a print (Base Set
  Charizard: €124 against €404), so they are shown only for cards with a reverse variant. Collection totals keep using
  the standard print: the collection doesn't record which finish you own, and the page says so.
- **Evolutions:** per species, from PokeAPI (`pokemon.evolves_from_dex`), and the import keeps them current. The card's
  stage decides what applies (`lib/catalog/evolutions.ts`): a Basic Pikachu doesn't evolve from Pichu, and V, VMAX, GX
  and ex cards don't evolve further. Regional forms share their species' line (a card of Galarian Meowth also lists
  Persian).

## 017 — A plain link to Cardmarket, without commission (2026-11-05)

- **What:** a card page links to the card on Cardmarket ("See offers on Cardmarket"), using the product id TCGdex
  publishes (`card_prices.cardmarket_id`). Without an id there is no link. Cardmarket because the site's prices already
  come from there, and it serves European buyers.
- **Wrong ids:** of 23,771 cards at TCGdex on 2026-11-05, 20,086 had an id and 1,807 of those shared it with another
  card (Stonjourner and Stonjourner V; `ex2` and `ex4`). The nightly job clears shared ids, so those cards have no
  link. Checked against Cardmarket's product list, every id exists; the only clearly wrong unshared ids found were three
  in `tk-sm-r`. Cards sharing an id also show the same price, which this decision doesn't change.
- **Why no commission:** earning from the links would be legal, but needs clear advertising labels, most likely Vercel
  Pro, tax reporting, and dropping "non-commercial" from the site. It would also make earning money from Pokémon's card
  images harder to defend, and the income looks very small. A commission setup needs a new assessment first.
- **Wording:** "See offers" rather than "Buy", as the site sells nothing. Vercel lists advertising the sale of a product
  as commercial use on Hobby, so the link stays neutral.
- **One link per card:** both finishes share one Cardmarket page, where the buyer filters on reverse holo (Filter →
  Extra → Reverse Holo). An `isReverseHolo=Y` parameter on the link was lost in Cardmarket's redirect when tried once.

## 018 — No estimated value on cards sharing a Cardmarket product (2026-11-05)

- **Problem:** TCGdex gives cards that share a product id (decision 017) the same prices, so at least one card in each
  group shows another card's price. Of 21,291 catalog cards on 2026-11-05, 1,807 in 865 groups shared an id (1,804 with
  a price), so at least 942 show a price that isn't theirs. They held €75,868 of the catalog's summed €343,841 (22%).
- **Checked against Cardmarket's pages:** `xyp-XY101` Mewtwo showed €5,550, the price of an XY Promos Mew with no offers
  (Mewtwo's own products are about €16–20). `ex4-6` Team Aqua's Walrein showed €131.01, Jolteon's price (its own trend:
  €3.26). `ecard3-33` Vaporeon showed €1,048.64, another print's price (its own: €15.82). Small amounts are wrong too:
  `swsh1-114` Stonjourner showed Stonjourner V's €1.43.
- **What:** the nightly job clears the prices along with the id on every card in such a group
  (`withoutSharedProducts`). Those cards show no value and no link, as cards without Cardmarket data already do.
- **Collection totals:** `my_collection_value` is unchanged: cards without a value already add nothing to the sums or
  the priced count. A total may therefore be too low, but is no longer inflated by another card's price, and the
  collection page says that cards without a value aren't counted.
- **Rejected:** keeping the price on the card whose name matches Cardmarket's product. This works for only 205 of the 865
  groups, since most share one name (holo and non-holo prints, say), and needs a second data source for little gain.
  Filling in the right prices from Cardmarket's own product list is a possible later step, but matching cards by name is
  unreliable: many products share a name, and the list has no card numbers.
- **Limits:** one card in each group loses a correct price. A run with `--sets` can't see an id shared with a card
  outside those sets, so it may restore a price until the next full run; production's nightly run covers every card. A
  card whose fetch fails keeps yesterday's row, so its partners may show a price for that one night. Card pages are
  cached for up to a week, so publishing needs the `catalog` cache refreshed once after the first nightly run. Without
  that, pages already cached keep the old value until they next refresh.
- **Rollback:** revert the change; the next nightly run restores the prices.

## 019 — A price range where the trend and 30-day average disagree (2026-11-05)

- **Why:** compared with Cardmarket's price guide, the trend was more than twice the 30-day average on 9.7% of cards over
  €100, against under 1.5% of cards under €10. The owner chose to keep values but show that uncertainty.
- **What:** a card page shows a range ("€4.05–€9.44") when the higher figure is at least twice the lower and at least €1,
  per finish. That was 413 of 19,848 priced cards on 2026-11-05. The €1 floor keeps a few cents apart on cheap cards from
  looking meaningful.
- **Unchanged:** collection totals still use the single estimate (`estimatedValue`).

## 020 — Card pages read prices in the browser (2026-11-05)

- **Why:** card pages are cached for a week or more to save Vercel's ISR quota (about 20,000 pages), and prices were part
  of that cached data. So a card page could show a price over a week old although the job refreshes them daily.
- **What:** `CardValue` reads the card's row in `card_prices` directly from Supabase in the browser, as it already did for
  currency and exchange rates. Values, ranges and the Cardmarket link are as fresh as the job, without any ISR writes. The
  catalog cache refresh mentioned in decision 018 is no longer needed for prices.
- **Trade-offs:** one more small database read per card page view, the value appears just after the rest of the page, and
  crawlers that don't run JavaScript see no price. The rest of the page stays cached.

## 021 — Celebrations Pikachu 5/25 is foil across the whole card (2026-11-05)

- **Why:** TCGdex calls `cel25-5` plain "Holo Rare", so it got classic holo: foil in an artwork window that this card
  doesn't have. Its artwork covers the whole card, and shops and pop reports list it as "Full Art Holo".
- **What:** `FULL_ART_HOLO_RARES` in `src/lib/catalog/effects.ts` lists such cards by hand and gives them `holo-full`,
  as the card data can't tell them apart. It lives in the rules, not in an override, so staging and production agree and
  a test covers it.
- **Not confirmed:** no source found says whether the foil is textured, so this uses plain whole-card holo.

## 022 — Modern trainers have their own artwork window (2026-11-05)

- **Why:** trainer cards print their artwork lower than Pokémon, but shared the Pokémon window. On `cel25-23` the foil
  covered the name bar and missed the bottom of the artwork. Reverse holo was off the same way.
- **What:** `cardFrame` gives trainers of Sword & Shield, Celebrations, Scarlet & Violet and Mega Evolution the frame
  `modern-trainer` (7.7 / 14 / 84.3 / 38.5), so card summaries now carry `category`. Measured on all 28 holo trainers of
  those sets, plus a sample of about 100 reverse holo trainers including Item, Tool, Stadium and Technical Machine.
  TCG Live's foil mask of `sv01-189` puts the foil in the same box.
- **Not done:** the same mask leaves the character out of the foil. Whether printed cards do too is unchecked, so the
  whole box stays foil. Older eras keep their windows, unmeasured for trainers.

## 023 — Gallery cards get their images from the main set, and full-art finishes (2026-11-05)

- **Why:** TCGdex lists all 190 Trainer Gallery and Galarian Gallery cards (`swsh9tg`, `swsh10tg`, `swsh11tg`, `swsh12tg`,
  `swsh12.5gg`) without an image, so they were hidden. The files exist under the main set, for example
  `en/swsh/swsh10/TG01`. All 190 answered 200 there, and a sample of 28 showed the right card. Their low rarities gave
  plain rares a foil window that these full arts don't have, and their gold cards got rainbow.
- **What:** `GALLERY_PARENT_SETS` in `src/lib/catalog/gallery.ts` names each main set. `fetchSets` fills in the image, so
  set counts and the daily sync agree, and `findMissingImages` still checks each file. This is the same printed card, so
  decision 006's rule against images from other editions doesn't apply. Finishes in `resolveEffectProfile`:
  - Secret rares (TG29, TG30, GG67–GG70): `gold`. Set lists and guides call them gold, and the scans show it.
  - Rare and Holo Rare (Character Rares): `holo-full`, as in decision 021.
  - Other rarities keep their rules: Ultra Rare and Full Art Trainer stay textured, Holo Rare V and VMAX stay `holo-full`.
- **Celebrations Mew 25/25:** `cel25-25` is `gold`, listed by hand in `GOLD_SECRET_RARES`. Listings call it gold and a scan
  shows it. TCGdex serves no image for it, so it stays hidden: images come only from TCGdex (006).
- **Not confirmed:** no readable source describes the foil texture of any gallery card. Bulbapedia and TCGCollector refuse
  automated reads. So Silver Tempest's V and VMAX cards (`holo-full`) differ from the same class in other galleries
  (Ultra Rare, textured).

## 024 — A System page in the admin area (2026-11-06)

- **Why:** refreshing the cache, importing and updating effects could only be done through Claude, and nothing showed when
  the jobs had last run.
- **What:** `/admin/system` shows the last import, cache refresh, effect update and price update, and counts of cards, prices
  and Cardmarket links. It has buttons for refreshing the cache, importing now and updating effects. Effects show the list
  first, and the update stops if the list has changed since. It refreshes the cache by itself when any card changed.
- **Log:** cache refreshes and effect updates are logged in `import_runs` under their own source, so this needed no schema
  change. The page reads and writes with the secret key, only through `requireAdminClient()`, as `import_runs` is closed to the
  site's users. "Last cache refresh" means a refresh of the whole cache; single pages also refresh by themselves.
- **Left out:** starting the price job, which runs on GitHub and would need a GitHub key at Vercel; deleting data and
  backups, where a misclick would cost too much.

## 025 — Covers for the sets without a TCGdex logo (2026-11-06)

- **Why:** 11 sets with cards showed only their name. `findMissingLogos` checks for a WebP, so logos served only as PNG
  counted as missing, and TCGdex lists no logo for the rest.
- **What:** `src/lib/catalog/set-logos.ts` holds these by hand, and a logo in TCGdex's data still wins.
  - PNG from TCGdex: `xy3`, `hgss3`, `basep`.
  - The main set's logo from TCGdex, with the set's name: the five gallery sets, and Hidden Fates for `sma`.
  - Own copies in `public/brand/sets`: `sv05` and `svp`; `me06` (Delta Reign) from the owner (2026-11-13), until TCGdex has one.
- **Source of the copies:** the Pokémon TCG API (pokemontcg.io), chosen by the owner. Its pages have no terms for its images,
  and say nothing about copying them. It is deprecated and goes offline on 1 March 2027, so the site stores copies rather
  than linking there. The logos themselves belong to the Pokémon rights holders, as the site's footer says, and the footer
  names the source.
- **Not automatic:** a new set with the same problem shows its name until it is added to the list.
- **Since 2026-11-13:** the nightly sync also stores a logo TCGdex adds later to a set stored without one (`findSetsGainingLogo`), which then wins over our copy; before, a logo alone changed no count and was never picked up.

## 026 — Illustrator pages don't count every card while building (2026-11-06)

- **Why:** `illustrator_stats` counts all cards per illustrator. Run on its own it takes about 0.6 s, but during a build it
  has passed the 3 s limit for anonymous reads, stopping Staging tests several times and one production build. The cause under
  load is likely several processes querying a small free database at once, which isn't proven.
- **What:** `POPULAR_ILLUSTRATORS` lists the 24 most prolific illustrators for pages built ahead, as `POPULAR_POKEMON` does. The
  list can go out of date without harm, as other pages render on first visit. The three remaining reads of the view use
  `retryOnTimeout`, which tries again twice after a timeout, and only then.
- **Rejected:** raising the time limit, which guards the database against slow queries; and storing the counts on `illustrators`,
  which needs a schema change and something to keep them correct.

## 027 — The price job checks ids against Cardmarket's product list (2026-11-06)

- **Why:** the site must not link to the wrong card or show its price. TCGdex gave `tk-sm-r-6`, `-17` and `-26` ids of Fighting
  Energy. They were the only unshared ids of 18,279 whose names had nothing in common with Cardmarket's product.
- **What:** each night `scripts/refresh-prices.ts` reads Cardmarket's list of Pokémon singles and clears the id and prices of a
  card whose name doesn't match its product, or whose id isn't in the list. Without the list the job stops, so unchecked ids
  are never written and yesterday's prices stay.
- **Limit:** names can't tell prints of the same card apart, as the list has no card numbers. Another print of the same
  Pokémon with a wrong id isn't caught, unless the id is shared (decision 018).

## 028 — Visible to search engines and AI answers (2026-11-07)

- **Why:** the owner wants the site to be found in search engines and cited in AI answers, without lending it to AI
  training.
- **What:** AI search bots are let in and training crawlers are denied by name (firewall change in `docs/security.md`).
  Card, set and Pokémon pages get descriptions built from the fields the page shows (`src/lib/seo.ts`): number, set,
  year, rarity and illustrator; a missing field is left out, never guessed. Pokémon page titles read "Pikachu cards". The homepage is titled "PokeBok — Pokémon Card Catalog & Collection Tracker" and its description starts "For Pokémon card collectors" (chosen by the owner); tag pages give their card count and text, themes their own text or count.
  Pages carry JSON-LD: a card as a `VisualArtwork` with artist, set and Pokémon, breadcrumbs on card and set pages,
  and `WebSite` on the homepage.
- **Rejected:** `Product` for cards, which Google expects with offers or reviews; finishes in the description, as the
  holo effect is our rendering rule, not a printed fact.
- **Security:** JSON-LD needs `dangerouslySetInnerHTML`; `src/components/seo/json-ld.tsx` is the one new exception in
  `.semgrep.yml`. It only writes `JSON.stringify` output with every `<` escaped, and a test feeds it `</script>`.
- **Freshness:** the sitemap gives sets and cards the `updated_at` their import wrote, and no date for pages without a
  reliable one. After an import, the daily sync (and the System page's import) announces the imported sets and their
  cards with images through IndexNow (`src/lib/indexnow.ts`), for Bing, which ChatGPT search builds on, and others.
  Only production announces. The key is public by design and served from `public/<key>.txt`, so `.gitleaks.toml` allows
  that exact value (approved by the owner); a failed announcement is
  logged and never fails the sync. Google doesn't use IndexNow and reads the sitemap's dates instead.

## 029 — Bronze, lavender and salmon; "View all" for new cards and picks (2026-11-09)

- **Why:** the dark theme was indigo on indigo (background, panels, edges and links all violet), so text and surfaces
  ran together. The owner asked for easy reading and fewer look-alike colours, with their favourites: lavender,
  bronze and salmon, all three "without looking like a clown site".
- **Colours:** a near-neutral base (dark `#121116`, light `#f7f5f2`), so surfaces differ by lightness, and three
  colours with one job each, never two on one element: **bronze** for what you press (primary buttons `--cta`,
  focus `--focus-ring`, `border-focus` on fields), **lavender** for what you read and follow (links and small
  headings `--accent`, the one glow `--stage-glow-2`), **salmon** for what marks (the wishlist heart `--mark`,
  "Bok" in the logo `--brand`, the second glow of page tops `--stage-glow`). Yellow and red are gone. All text
  pairs are at least 4.5:1 (body text over 15:1); in the light theme lavender and `--mark` are deepened for that,
  while `--brand` stays true salmon (a logo has no contrast minimum). Rows of tinted panels (series on Sets,
  prolific illustrators) take turns through the three plus a calm sage and gold. Danger (red) and success (green)
  messages keep their usual colours.
- **Text over art:** inside `text-on-art` the muted greys become the main text colour, and art fades out more
  at the top on phones; the recommendations art (an owl with its cards, `/brand/recommendations-owl.webp`, since
  2026-11-10) fades softly from the top corner like the Themes page top. Measured with the text hidden, behind each line, at five widths in both themes: at least 4.8:1.
- **Page tops with art (2026-11-10):** Themes, Sets and Illustrators share one component (`PageTop`; Illustrators
  keeps its search box under the text, outside the text's halo). Themes: one landscape running through the themes, from a starry night
  over snowy peaks, autumn trees and blossom to a sunny coast (`/brand/themes-top.webp`); Sets: owls sorting cards into boxes (`/brand/sets-top.webp`); Illustrators: an owl drawing a card on a rainy
  evening (`/brand/illustrators-top.webp`), all made for PokeBok.
  The text sits in the top corner at every width, and the art fades out softly around it with a mask of a fixed size
  from that corner (60 × 26 rem, clear for the first third and then easing in with the glows' curve, as a shorter
  fade looked abrupt), so the landscape shows to the right and below, the same on a phone and a wide screen. It is about 40 px taller than the theme tiles at every width, so it reads as the page
  top and not as one more theme; no search box, as the list of themes stays short. Text contrast: at least 7.6:1 (Themes) and 9.1:1 (Sets).
- **Logo:** recoloured, not redrawn: the red cover is salmon, the yellow ball, ribbon and sparkles bronze (with a
  soft white shine so the ball still reads as shiny), the blue arcs lavender. Favicon, Apple icon and share images
  were made again from the new mark.
- **View all:** the homepage's latest cards link to `/new` (every card of the three newest sets, newest first, in
  pages of 48 like themes; in the sitemap). "Cards you might like" expands in place instead: up to 48 picks, a
  "Show all N" button turns the row into a grid and "Show fewer" folds it back. No separate page, as the picks are
  personal and loaded in the browser; no pop-up, as it covers everything on phones and the back button doesn't
  close it.

## 030 — One card corner everywhere, and depth that shows in the dark (2026-11-10)

- **Why:** the site had seven kinds of rounding (pill buttons, 8 to 32 px panels, the card's own corner), which
  didn't belong together. The owner wants every rounded corner to look like a Pokémon card's, consistently. And in
  the dark theme the navigation looked flat: shadows barely show on a near-black page.
- **Corners:** one radius, `--radius-corner` (`rounded-corner`, 12 px). A strict 3 mm on 63 mm at the size cards
  are shown in lists is about 9 px; tried first, it looked square beside the cards, so the owner chose 12 px. A
  button inside a container with 4 px padding (the main menu, a switch, the search button) uses
  `rounded-corner-inner` (8 px), so the two corners run parallel. Panels, page tops, buttons, fields, tags,
  menus and switches all use it. Card images keep the true proportion (`rounded-card`, 4.8 % / 3.4 %), as they
  are cards. Only circles stay circles: the round icon buttons in the header, the letter index on Illustrators,
  the scroll arrows, status dots and thin progress bars.
- **Depth:** `--shadow-raised` (the chosen option of a switch and the main menu, the chosen tab of the phone's
  bottom bar), `--shadow-track` (the sunken track it sits in), `--shadow-bar` and `--shadow-bar-up` (the edge
  of the header and of the bottom bar), and `--tactile-light` (the top edge of a tactile button). In the light
  theme they are soft shadows; in the dark theme raised things catch light along their top edge and get a faint
  light outline, as a shadow alone can't be seen there. Panels in the dark get the same faint top edge.
- **Bronze (2026-11-10):** the light theme uses the dark theme's button bronze (`#d29a5c`, dark text 7.6:1) instead
  of a deep bronze with white text. Focus stays a darker bronze (`#a86a2e`, 4.1:1 against the page), as focus needs
  3:1 and the button bronze reaches only 2.3:1 on a light page.

## 031 — The one glow is bronze (2026-11-10)

- **Why:** with a lavender glow, the lavender small headings and links sat on a lavender wash. Tried by the owner.
- **What:** `--stage-glow-2` and `--card-glow` are bronze (light `rgb(210 154 92 / 0.34)`, dark `/ 0.24`): page
  tops, featured sections and the glow behind a card. Bronze is now what you press and the one glow; lavender is
  only what you read and follow. Tinted rows start from the bronze glow and then take lavender, salmon, sage and gold
  in turn. Homepage text over washes and art measured again: at least 5.1:1.
- **Clickable section titles (2026-11-10):** a section title with a page behind it (Latest cards, Latest sets, the
  related cards on a card page) is a link to that page, like the featured sections' titles; the "View all" link
  beside it stays, as a title doesn't look tappable on touch screens.
- **A softer glow (2026-11-10):** the one glow starts at 70 % of its strength instead of full and fades out
  further (60 × 40 rem from its corner instead of 44 × 30; a tile's glow 34 × 24 instead of 26 × 18), as it looked
  strong and small on the page tops. The theme tiles, whose art lies over the glow, look the same as before.
  Homepage text over washes and art: at least 5.3:1.
- **No salmon page-top glow (2026-11-10):** the owner didn't like the salmon glow from the bottom corner of the
  Illustrators and account tops. Every page top now has only the bronze glow from the top corner (`stage-violet`);
  the `stage-glow` utility and its `--stage-glow` token are gone. Salmon still glows behind the homepage's hand.
- **Page-top art in the dark (2026-11-10):** pale art fading out over a near-black panel left a milky grey haze,
  much more visible than in the light theme. Four versions were compared on Themes and Sets (a weaker glow barely
  changed it); in the dark theme the page-top art is now darkened a little (`brightness .62`, `contrast 1.15`,
  `saturate 1.1`). Better still is a night version of the art made for the dark theme (`image.dark` in `PageTop`):
  only the version for the current theme is shown and fetched. Themes, Sets, Illustrators and the recommendations
  art all have one (`/brand/*-dark.webp`, made by the owner); the darkening remains for a page top without one. Background art only: card images are never filtered. Text contrast on all three page tops: at
  least 9.8:1. Focus stays bronze everywhere (fields, the search box), as the owner wants.

## 032 — Hovering turns things lavender (2026-11-10)

- **Why:** lavender on hover was liked but patchy: menus and icon buttons turned lavender only in the light theme
  (white in the dark), the Collection side menu and the scroll arrows only changed their surface, card names not
  at all.
- **Rule:** anything you can click that isn't a button turns lavender on hover, in both themes: text links,
  section and banner titles, card and set names, tags, the main menu and switches, the Collection side menu, icon
  buttons, page numbers and the scroll arrows (`--hover-text` is the link colour in both themes, `--hover-bg` a
  lavender tint). Buttons (bronze and raised) keep their own look, so they read as buttons. Focus stays bronze.

## 033 — Paged galleries show a skeleton at once (2026-11-10)

- **Why:** the Next.js dev tools flagged "URL data outside of Suspense" on `/themes/[slug]/page/[n]`: pages after
  the first read their number from the URL before anything can show, so a click waited on the server. Paging
  links are not prefetched on purpose (every prefetched page is rendered and stored by Vercel).
- **What:** the "Stream" fix rather than "Block" (`instant = false` only hides the insight): a `loading.tsx` with
  the gallery skeleton in every `page/[n]` segment (themes, tags, illustrators, Pokémon, new cards), the segment
  that changes when moving between pages, and on the theme and tag pages, like the illustrator and Pokémon pages
  already had. Checked in dev by clicking from the lists into a theme, a tag and new cards and paging on: no
  insight and no warning left.

## 034 — A theme page opens with the theme's art (2026-11-10)

- **Why:** clicking a theme tile, the owner expected to meet its art again on the theme page. Two sketches were
  compared on the real page: the art as a page top with the text in its corner (like Themes and Sets), or the art
  whole, without text, with the title below. The owner chose the second.
- **What:** every page of a theme (also page 2 and on, so paging stays in the theme) starts with the theme's art as
  a band (3:1 on phones, 4:1 from 640 px, 5:1 from 1024 px, cropped from the middle), raised like the page tops
  (their edge and `shadow-stage`, plus `--art-edge`: a light top edge that shows in the dark theme, where a
  shadow barely does). Title, text and card count follow below on the plain page, so their contrast never depends
  on the art. A theme page is a detail page and the art is its face; the overview pages keep text in their tops.

## 035 — Detail pages without art gather their text in a panel (2026-11-10)

- **Why:** on an illustrator's page the name and biography floated on the page, the only kind of page without a top.
  Two sketches were compared: the text alone in a panel with the glow, or with three of their cards beside it (which
  repeated the cards right below). The owner chose the text alone.
- **What:** `DetailTop`: the title and what there is to say (biography, facts, the Bulbapedia credit) in one raised
  panel with the page tops' edge, shadow and bronze glow; later pages show the name only. Used on illustrator and
  Pokémon pages (decision 036). Contrast in the panel: at least
  4.75:1 (the small credit line in the light theme).

## 036 — Pokémon facts, and centred tag pages (2026-11-10)

- **Why:** a panel with only "#0025 Pikachu" in it would have been an empty box, so the owner asked for facts about
  every Pokémon first. Tag pages have little to say beyond their name, so they get no panel.
- **Facts:** plain facts from PokéAPI's open data (the CSV files the import already reads for names): category,
  types, generation, height, weight, legendary or mythical. `npm run pokemon:facts` (scripts/pokemon-facts.ts)
  writes them once to `data/pokemon-facts.json` (1,025 species), so pages never depend on PokéAPI and no database
  change was needed; run it again when new species come out. No Pokédex entries: those are The Pokémon Company's
  writing. A missing fact is left out, never shown as unknown.
- **Summary:** from our own catalog, like an illustrator's (`describePokemon`): how many cards and over which
  years, who drew it most (only illustrators with more than one card of it) and its Special Illustration and
  Illustration Rares. Its count was checked against the page's own count on five Pokémon.
- **Panel:** `DetailTop` with the Pokédex number above the name (in the muted grey: the subtle grey reached only
  4.3:1 where the glow is strongest), the facts as the same tiles as a card's details (`Fact`, now shared), the
  summary and a PokéAPI credit; later pages show the name only. The footer now credits PokéAPI for names and facts.
  Contrast: at least 4.75:1.
- **Tag pages:** breadcrumb, title, description and card count are centred over the grid.

## 037 — An About page with FAQ (2026-11-11)

- **Why:** new visitors had no page saying what PokeBok is, who makes it or where its data comes from. The owner chose
  one combined page to start with; About and FAQ can be split later if the page grows.
- **What:** `/about`, linked first in the footer and listed in the sitemap. A personal part in the owner's voice (the
  owner's passion project, made for their own use first and shared, always free, no ads, analytics or tracking
  cookies, English cards only, always being improved; the owner's name, no photo), a list of what the site can do,
  and plain questions and answers
  that stay visible without JavaScript. Every answer was checked against the code and the decisions it rests on
  (prices 018–020, Cardmarket links 017, finishes 010 and `EFFECT_LABELS`, accounts 007).
- **Wording:** "no analytics or tracking" rather than "collects nothing", because the hosting providers keep server
  logs, as the Privacy Policy says. The question on reporting mistakes shows only when `NEXT_PUBLIC_CONTACT_EMAIL` is
  set, so the page never offers an address that doesn't exist.
- **Not in the header:** the header and the phone bar already hold five items.
- **Also fixed:** the `/new` description still said Japanese sets from before decision 012.

## 038 — Anonymous visit counts with Vercel Web Analytics (2026-11-14)

- **Why:** the owner wants to see which pages are used, where visitors come from and on which devices, to know what
  to improve. Until now the site had no analytics at all (037).
- **What:** Vercel Web Analytics (`@vercel/analytics`, `SiteAnalytics` in src/components/analytics.tsx, in the root
  layout). It sets no cookies and stores nothing in the browser; Vercel counts a visitor by a hash of the request
  that changes every day. The script and its reports go to our own domain (`/_vercel/insights/`), so the CSP needs
  no new origin. Query strings and fragments are dropped before sending (`stripQuery`): some links carry one-time
  tokens (password reset, email change), and search terms are the visitor's own. The referring page is cut down to its origin (`referrerOriginScript`, an inline `<head>` script) before the script reads it, since a site may send its full URL. Nothing calls `identify` or custom events, so the script keeps nothing in localStorage. Email links with tokens go to `/auth/callback`, a route handler that renders no page, so they never reach the script at all; page paths hold no personal data.
- **Wording:** About now says "no tracking cookies" and that visits are counted anonymously; the Privacy Policy lists
  what a visit count records, its legal basis (legitimate interest) and that Vercel keeps it. No consent banner: no
  cookies or device storage are used.
- **Turning it on:** Web Analytics must also be enabled for the project in Vercel (Analytics tab); without that the
  script's reports are not stored.
