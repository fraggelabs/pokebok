<div align="center">

<img src="docs/assets/readme-hero.webp" alt="PokeBok — cherry blossom landscape banner" width="100%" />

<br />
<br />

<a href="https://www.pokebok.com">
  <img src="public/brand/pokebok-mark-v2.svg" alt="PokeBok logo" width="68" height="68" />
</a>

# PokeBok

**Collect What You Love — _The cards are the stars._**

A free, ad-free gallery & collection tracker for English Pokémon cards, live at **[www.pokebok.com](https://www.pokebok.com)**.

[![Live Site](https://img.shields.io/badge/Live-www.pokebok.com-d29a5c?style=flat-square&logo=vercel&logoColor=17120d)](https://www.pokebok.com)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-1c1a1f?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-5a48b0?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8?style=flat-square&logo=tailwindcss&logoColor=17120d)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_17-3ecf8e?style=flat-square&logo=supabase&logoColor=17120d)](https://supabase.com/)

</div>

---

## Why PokeBok?

PokeBok started as a personal passion project: a calm, cozy place to browse English Pokémon cards, appreciate their artwork, and keep track of a binder — without pop-ups, paywalls, affiliate clutter, or tracking cookies.

- **Always free & non-commercial** — no ads, no paid tiers, no sponsored links.
- **Privacy-first** — strictly necessary cookies only (session + light/dark theme), cookie-free anonymous visit counts, and full GDPR data export & account deletion.
- **Cards first** — warm neutral surfaces in light and dark mode so the illustrations always take center stage.

## What's inside

- **20,000+ English cards, synced nightly** — Search the full catalog, browse set by set, or jump straight to the newest releases from [TCGdex](https://tcgdex.dev/).
- **Interactive holographic finishes** — Over 10 distinct foil profiles (_Holo_, _Reverse Holo_, _Textured Full Art_, _Illustration Foil_, _Rainbow_, _Gold_, _Shiny Glitter_, _Cosmos_, _ACE SPEC_) backed by 400+ custom artwork masks that shimmer as you move or tilt.
- **Explore by vibe & artwork** — Discover cards through curated visual themes (_Rainy Days_, _Under the Stars_, _In Bloom_, _Winter Wonderland_) and AI-assisted artwork tags.
- **Illustrator spotlights & Pokémon lore** — Dedicated illustrator pages with biographies ([Bulbapedia](https://bulbapedia.bulbagarden.net/)), plus Pokémon pages with facts ([PokéAPI](https://pokeapi.co/)) and evolution chains.
- **Daily market value estimates** — Cardmarket price trends converted into 12 currencies (ECB exchange rates), transparent value ranges when averages diverge, and neutral links to Cardmarket with zero commission.
- **Your private binder** — Track owned cards and estimated collection value, keep a wishlist, and get personalized _"Cards you might like"_ suggestions.

## Under the hood

| Layer                      | Technology                                                                                           |
| -------------------------- | ---------------------------------------------------------------------------------------------------- |
| **Framework**              | Next.js 16 (App Router, Cache Components, Partial Prefetching) & React 19                            |
| **Styling**                | Tailwind CSS v4 with semantic design tokens (`src/app/globals.css`) and flash-free cookie theme init |
| **Database & Auth**        | Supabase (Postgres 17, Row Level Security on every table, optional TOTP 2FA, required for admins)    |
| **Bot & Abuse Protection** | Cloudflare Turnstile (interaction-only), strict security headers (CSP, HSTS, COOP), Vercel Firewall  |
| **Testing & Security CI**  | Vitest (unit + RLS integration against staging), Playwright E2E, Semgrep, Gitleaks & OWASP ZAP       |
| **Hosting**                | Vercel (`lhr1` / London, next to `eu-west-2` Supabase)                                               |

## Getting started

Requires **Node.js 20.9+** (developed on Node 24/26).

```bash
npm install
cp .env.example .env.local   # fill in your Supabase values
npm run dev                  # http://localhost:3000
```

Database migrations live in `supabase/migrations/` and are applied in timestamp order.

<details>
<summary><strong>Project layout & available npm scripts</strong></summary>

### Project layout

```text
src/app/            Routes (Next.js App Router)
src/components/     UI components (layout, theme, cards, ui)
src/lib/            Framework-independent logic (catalog, holo, prices, theme) + unit tests
e2e/                Playwright end-to-end tests (desktop + mobile)
tests/              Staging guard & database RLS integration tests
supabase/           Postgres migrations
scripts/            Catalog import, holo mask generation, tagging & security checks
docs/               Architecture decisions, security model & launch notes
```

### Scripts

| Script                     | What it does                                                               |
| -------------------------- | -------------------------------------------------------------------------- |
| `npm run dev`              | Start the local development server (`http://localhost:3000`)               |
| `npm run build`            | Production build                                                           |
| `npm run check`            | ESLint, TypeScript (`next typegen && tsc`), Prettier & unit tests          |
| `npm test`                 | Unit tests (Vitest)                                                        |
| `npm run test:e2e`         | End-to-end tests in Chromium (desktop + mobile, wired to staging)          |
| `npm run test:integration` | Row Level Security & privilege tests against staging                       |
| `npm run security:config`  | Verify repository security rules (workflows, secrets, staging guard)       |
| `npm run format`           | Format the codebase with Prettier                                          |
| `npm run import:tcgdex`    | Import/refresh the English catalog from TCGdex (`-- --dry-run` for report) |
| `npm run check:search`     | Run search quality checks against the database                             |
| `npm run effects:apply`    | Recompute card holo finishes from rules (`-- --dry-run` for report)        |
| `npm run holo:masks`       | Generate artwork holo masks (`public/holo-masks/`)                         |
| `npm run tags:sheets`      | Build contact sheets for visual artwork tagging                            |
| `npm run tags:import`      | Import artwork tags from TSV (`-- --file=… --source=ai`)                   |
| `npm run set-admin`        | Grant or revoke the admin role (`-- --email=…`, `--remove`)                |
| `npm run backup:user-data` | Create or decrypt an encrypted user-data backup (`-- --decrypt=file.bin`)  |

</details>

## Documentation & Security

- **[Architecture Decisions](docs/decisions.md)** — Design trade-offs, theming, holo rules, caching and pricing logic.
- **[Security & Environments](docs/security.md)** — Fail-closed staging guard, RLS test coverage and release process.
- **[Launch Checklist](docs/launch.md)** — Running your own instance on Supabase, Vercel and Cloudflare Turnstile.
- **[Security Policy](SECURITY.md)** — How to report a vulnerability responsibly.

## Credits & Disclaimer

- Card catalog, images and Cardmarket figures via **[TCGdex](https://tcgdex.dev/)**.
- Pokémon names and species facts via **[PokéAPI](https://pokeapi.co/)**.
- Illustrator biographies via **[Bulbapedia](https://bulbapedia.bulbagarden.net/)**.

PokeBok is an unofficial, non-commercial fan project and is not affiliated with, endorsed by, or sponsored by Nintendo, Creatures, GAME FREAK, or The Pokémon Company. Source code is published for transparency (**All Rights Reserved**).
