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

## 004 — Theme stored in a cookie, applied by an inline script (2026-10-31)

Follows the Next.js 16 guide "Preventing flash before hydration". Reading the cookie on the server would make every
page dynamic; the inline script keeps pages statically renderable and still avoids a flash. Removing the cookie
returns to the OS preference.
