# Security: environments, tests and rules

Read this before changing anything that touches auth, the database, environment variables, CI or
the tests.

## Environments

|                  | Production                                                          | Staging                                                                                                     |
| ---------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Site             | www.pokebok.com (Vercel Production)                                 | Vercel Preview deployments (one per branch, behind Vercel Authentication), local builds on `localhost:3100` |
| Data             | Real users                                                          | Public catalog only + throwaway test users. **Never copy user data to staging.**                            |
| Vercel variables | Target _Production_ only                                            | Target _Preview_ only, pointing at staging                                                                  |
| Local file       | `.env.local`                                                        | `.env.staging.local`                                                                                        |
| CI secrets       | None in this public repository (scheduled prod jobs live privately) | `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_PUBLISHABLE_KEY`, `STAGING_SUPABASE_SECRET_KEY` (`staging-tests`) |

Preview deployments are behind Vercel Authentication. Cron jobs run on Production only. Staging Auth
sends email only to members of the Supabase organization (default SMTP), and test users are created
pre-confirmed through the admin API, so tests never email anyone.

Scheduled production jobs (weekly encrypted user-data backups and nightly price refreshes) run from
a separate, private operations repository (`pokebok-ops`) so that production secrets and backup
artifacts never live in this public repository.

## The staging guard (fail-closed)

`tests/guard/staging-env.ts` is the single gate for everything that reaches a database in tests:
integration tests, Playwright, the ZAP scan and the staging scripts.

- Only refs in `STAGING_PROJECT_REFS` are accepted; production's ref is explicitly refused.
- Values come from `STAGING_SUPABASE_*` (CI) or `.env.staging.local`, **never** `.env.local`.
- Both keys are tried against the staging URL; a key from another project gets 401 and the run stops.
- Missing values, an unknown project or a paused project stop the run before any test starts.
- Each test file and helper also calls `assertStagingUrl()` before creating a client.
- The local server for E2E/ZAP gets every app variable set explicitly (`tests/guard/server-env.ts`),
  so nothing from `.env.local` can leak into the build.
- `scripts/security/check-config.ts` (run in CI and as a unit test) fails if a test config or test
  file bypasses the guard, or if any workflow in this repository references a production secret.

To add a staging project (e.g. after recreating it): add its ref to `STAGING_PROJECT_REFS`, apply
all migrations, then `npm run staging:seed`.

## Running the tests

Locally (needs `.env.staging.local`, see `.env.example`):

```bash
npm run check                 # lint, types, formatting, unit tests (incl. guard + config rules)
npm run staging:check         # is staging approved, awake, and are the keys valid?
npm run test:integration      # RLS, API, privilege and session tests against staging
npx playwright test           # whole E2E suite against a local build wired to staging
npm run test:security         # only the security integration + E2E tests
npm run security:config       # repository security rules
```

ZAP needs Docker: `npm run staging:serve` in one terminal, then
`bash scripts/security/zap-scan.sh http://localhost:3100` (refuses any host but localhost).

In GitHub Actions:

| Workflow                              | When                            | What                                                                                                                                                             | Secrets      |
| ------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `CI` (`ci.yml`)                       | push, PR                        | lint, types, formatting, unit tests                                                                                                                              | none         |
| `Security` (`security.yml`)           | push, PR, Mondays               | config rules, npm audit (prod, high+), Gitleaks (full history), Semgrep (OWASP, Next.js, TS, secrets, `.semgrep.yml`)                                            | none         |
| `Staging tests` (`staging-tests.yml`) | push (not PRs), Mondays, manual | `staging-rls`: guard + integration tests; `staging-e2e`: security E2E (push) or whole suite (weekly); `zap`: baseline + gentle active scan of localhost (weekly) | staging only |

Any failure turns the run red. Nothing is skipped silently: a paused staging project fails the
first step with a message.

## Before production: one branch per change, tested on staging

Every push to `main` goes live as soon as Vercel has built it. The release gate is:

1. Start each change on its own branch from the latest `main` (`git switch -c <short-name> origin/main`).
   Push it (with the owner's approval) and open a pull request against `main`. The push gives the
   branch a preview deployment against the staging database, and CI, Security and Staging tests run
   on it (Staging tests never run for pull requests, so a fork can never reach the staging keys).
2. Wait until CI (`check`), Security (`static`) and Staging tests (`staging-rls`, plus
   `staging-e2e`) are green for the branch's latest commit.
3. Publish with the owner's approval by fast-forwarding `main` to that exact commit: if `main` has
   moved, rebase the branch on it first and wait for the tests again, then
   `git push origin <sha>:main`. GitHub then marks the pull request as merged. Do not use the merge
   buttons: they create a new, untested commit.
4. Record production changes in the private operations repository and delete the merged branch.

Only one staging database is shared by all branches. A branch with a database migration applies it
to staging (rule 5), so finish or roll back that migration before another branch relies on staging.

## Supabase Free pausing

Free projects are paused after a period of inactivity. Every push and the weekly run use staging,
which normally keeps it awake. If it is paused anyway, `staging:check` fails with "paused", so
staging tests fail closed. Restore `pokebok-staging` in the Supabase dashboard (data is kept) and
re-run the workflow.

## Rules for people and AI agents

1. Never run tests, seeds or scans against production. Use the staging guard; never weaken it.
2. Never copy production user data anywhere. Staging users are throwaway test accounts.
3. Never put secrets in code, logs, reports or chat. `NEXT_PUBLIC_*` values are public by design.
4. The secret-key client (`createAdminClient`) only after verifying the user, never with an id from
   the request; Semgrep enforces where it may be used. Admin code gets it only from
   `requireAdminClient()` (`src/lib/admin/privileged.ts`).
5. Database changes: migration file → apply to **staging** → `npm run test:integration` → owner's
   approval → apply to production (after a manual run of the backup workflow in the private ops
   repository). Keep a tested rollback SQL for each migration (Supabase Free has no point-in-time
   recovery).
6. New table or view: RLS on, grants explicit, then classify it in
   `tests/integration/security.integration.test.ts` (the inventory test fails until you do). New
   tables and sequences give `anon` and `authenticated` **no** rights by default, so the migration
   must `grant` exactly what visitors need (see `20261103120000_no_default_table_grants.sql`).
7. Workflows: `permissions: contents: read`, actions pinned to a commit SHA, no
   `pull_request_target`, and **no production secrets** in this public repository.
8. Changes to production configuration (Vercel variables, firewall, Supabase Auth settings) need the
   owner's explicit approval each time; record the old value in the private ops change log first so
   it can be restored.
9. Publishing: one branch and pull request per change; `main` only after CI, Security and Staging
   tests are green for the same commit on that branch (see "Before production"). Every push, to any
   branch, needs the owner's approval.
