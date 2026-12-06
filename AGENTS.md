<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project Overview

- **PokeBok:** Non-commercial gallery and collection tracker for English Pokémon cards, live at `www.pokebok.com`.
- **Stack:** Next.js 16 (App Router + Cache Components), React 19, TypeScript, Tailwind CSS v4, Supabase (eu-west-2), Vercel, and TCGdex as catalog data source.
- **Public repo / Private ops split:** This repository is public and holds **no production secrets**. Weekly encrypted user-data backups, nightly price refreshes, and internal production change logs live in a separate private `pokebok-ops` repository.
- **Owner & Language:** The project owner is Andreas (product owner, non-developer).
  - Reply to Andreas in **Swedish** and explain clearly without unnecessary jargon.
  - The website UI, code, comments, and public docs remain in **English**.

## Key Documentation

- Read `docs/security.md` before changing anything that touches auth, the database, environment variables, CI, or tests.
- See `docs/decisions.md` for architecture decisions and `docs/launch.md` for deployment notes.

## Development & Verification

- **Dev server:** `npm run dev` (runs on `http://localhost:3000`).
- **Before committing:** Run `npm run check` (lint, typecheck, Prettier formatting, and unit tests) and `npm run build`.
- **Styling:** Use semantic design tokens in `src/app/globals.css` (`bg-surface`, `text-text-muted`, `border-border`, etc.) rather than raw colors.
- **Visual QA:** Inspect zoomed-in edges carefully before declaring visual or UI work finished.

## Collaboration, Git & Security Rules

- **Git pushing:** Never push to any branch without Andreas's explicit approval each time.
- **Release process:** One feature branch and PR per change; test against staging and wait for CI (`check`), Security (`static`), and Staging tests (`staging-rls`, `staging-e2e`) to pass before fast-forwarding `main` (with Andreas's approval).
- **Secrets & env files:**
  - Never paste, print, or request secret keys in chat.
  - Never output values from `.env.local` or `.env.staging.local`, and never commit any `.env*` file other than `.env.example`.
  - Never add production secrets (`SUPABASE_SECRET_KEY`, `BACKUP_PASSPHRASE`) to workflows in this public repository.
- **Accounts & passwords:** Never create personal accounts or enter passwords on the owner's behalf.
- **Database & staging guard:**
  - Never run tests, seeds, or scans against production. All database tests must go through `tests/guard/staging-env.ts` using `.env.staging.local`.
  - Never copy production user data to staging.
  - Database migrations and production data or config changes (Vercel env vars, firewall, Supabase Auth) require Andreas's explicit approval; apply migrations to staging and run `npm run test:integration` first, and keep a rollback SQL script.
- **Privacy:** Do not collect or log unnecessary visitor data.
