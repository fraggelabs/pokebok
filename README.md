# Pokébok

An English-language gallery and collection tracker for **Japanese** Pokémon cards.
English website. Japanese cards. The cards are the stars.

Unofficial, non-commercial fan project.

## Getting started

Requires Node.js 20.9+ (developed on Node 26).

```bash
npm install
cp .env.example .env.local   # then fill in the Supabase values
npm run dev                  # http://localhost:3000
```

Database migrations live in `supabase/migrations/` and are applied to the Supabase project in timestamp order.

## Scripts

| Script                      | What it does                                                                       |
| --------------------------- | ---------------------------------------------------------------------------------- |
| `npm run dev`               | Development server                                                                 |
| `npm run build`             | Production build                                                                   |
| `npm run check`             | Lint, typecheck, formatting and unit tests                                         |
| `npm test`                  | Unit tests (Vitest)                                                                |
| `npm run test:e2e`          | End-to-end tests in Chromium, desktop + mobile                                     |
| `npm run format`            | Format the codebase with Prettier                                                  |
| `npm run import:tcgdex`     | Import/refresh the Japanese catalog from TCGdex (`-- --dry-run` for a report only) |
| `npm run verify:card-names` | Check curated "official" English names against TCGdex's English cards              |
| `npm run check:search`      | Run the search quality checks against the database                                 |
| `npm run test:integration`  | Data isolation (RLS) tests against the real database (needs the secret key)        |
| `npm run backup:user-data`  | Encrypted backup of user data (`-- --decrypt=file.bin` to read one)                |
| `npm run tags:sheets`       | Contact sheets of artwork cards for visual tagging (`.cache/sheets`)               |
| `npm run tags:import`       | Load artwork tags from a TSV (`-- --file=… --source=ai`)                           |
| `npm run set-admin`         | Grant the admin role to an account (`-- --email=…`, `--remove` to revoke)          |
| `npm run effects:apply`     | Recompute each card's holo finish from the rules (`-- --dry-run` for a report)     |

## Project layout

```
src/app/            Routes (Next.js App Router)
src/components/     UI components (layout, theme, cards, ui)
src/lib/            Framework-independent logic (theme, navigation) + unit tests
e2e/                Playwright end-to-end tests
docs/               Architecture decisions
```

## Theming

All colors are semantic design tokens in `src/app/globals.css`, defined for both
`[data-theme="light"]` and `[data-theme="dark"]`. Components use the Tailwind names
(`bg-surface`, `text-text-muted`, `border-border`, …) and never raw colors.

The theme preference is stored in a `theme` cookie. An inline script in `<head>`
(`themeInitScript` in `src/lib/theme.ts`) applies it before first paint, so there
is no flash. Without a saved choice the OS preference is used.

## Decisions

See [docs/decisions.md](docs/decisions.md). Going live: [docs/launch.md](docs/launch.md).
