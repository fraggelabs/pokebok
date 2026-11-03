# Security: environments, tests and rules

Read this before changing anything that touches auth, the database, environment variables, CI or
the tests. The audit that set this up is in `docs/security-audit-2026-11.md`.

## Environments

|                  | Production                                                                                               | Staging                                                                                                                   |
| ---------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Site             | www.pokebok.com (Vercel Production)                                                                      | Vercel Preview deployments (branch `staging` → `pokebok-git-staging-fragge.vercel.app`), local builds on `localhost:3100` |
| Supabase         | `kctazhuvgrnsmwtqopfd` "Pokebok"                                                                         | `cgccknslgivfghkdohuj` "pokebok-staging" (Free, eu-west-2)                                                                |
| Data             | Real users                                                                                               | Public catalog only + throwaway test users. **Never copy user data to staging.**                                          |
| Vercel variables | Target _Production_ only                                                                                 | Target _Preview_ only, pointing at staging                                                                                |
| Local file       | `.env.local`                                                                                             | `.env.staging.local`                                                                                                      |
| CI secrets       | `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `BACKUP_PASSPHRASE` (only `backup.yml`, `prices.yml`) | `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_PUBLISHABLE_KEY`, `STAGING_SUPABASE_SECRET_KEY` (only `staging-tests.yml`)      |

Preview deployments are behind Vercel Authentication. Cron jobs run on Production only. Staging Auth
sends email only to members of the Supabase organization (default SMTP), and test users are created
pre-confirmed through the admin API, so tests never email anyone.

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
  file bypasses the guard.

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

| Workflow                                  | When                            | What                                                                                                                                                             | Secrets      |
| ----------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `CI` (`ci.yml`)                           | push, PR                        | lint, types, formatting, unit tests                                                                                                                              | none         |
| `Security` (`security.yml`)               | push, PR, Mondays               | config rules, npm audit (prod, high+), Gitleaks (full history), Semgrep (OWASP, Next.js, TS, secrets, `.semgrep.yml`)                                            | none         |
| `Staging tests` (`staging-tests.yml`)     | push (not PRs), Mondays, manual | `staging-rls`: guard + integration tests; `staging-e2e`: security E2E (push) or whole suite (weekly); `zap`: baseline + gentle active scan of localhost (weekly) | staging only |
| `Backup user data`, `Refresh card values` | schedule                        | production jobs                                                                                                                                                  | production   |

Any failure turns the run red. Nothing is skipped silently: a paused staging project fails the
first step with a message.

## Before production: Deployment Checks

**Status (2026-11-03): configured but not holding.** Vercel → Project → Settings → Build and
Deployment → Deployment Checks lists `check` (CI), `static` (Security) and `staging-rls` (Staging
tests) as required, but on this project (Hobby plan) Vercel assigned www.pokebok.com to
`dpl_3ZEHycDcYeKVXAZ66JUH917WXEfh` 0.2 s after its build was ready, while all three checks were still
running. So, today, nothing stops an untested commit on `main` from going live.

Until a working gate is in place, the gate is the **process**: every change goes to `staging` first;
only when CI, Security and Staging tests are green for that exact commit on `staging` is `main`
fast-forwarded to it (same commit, so the same code that was tested).

- Vercel matches the checks by **job name**. `npm run security:config` fails if one of the three
  jobs is renamed or its name appears in more than one workflow; after a deliberate rename,
  update the Deployment Checks in Vercel and `DEPLOYMENT_CHECK_JOBS` in
  `scripts/security/check-config.ts` together.
- The workflows and Vercel skip the same documentation-only changes.
- If staging is paused, `staging-rls` fails: restore staging (see below) and re-run the job.

## Supabase Free pausing

Free projects are paused after a period of inactivity. Every push and the weekly run use staging,
which normally keeps it awake. If it is paused anyway, `staging:check` fails with "paused" and the
Deployment Check `staging-rls` stays red, so production waits (fail-closed). Restore it in the
Supabase dashboard (pokebok-staging → Restore project) or ask Claude to use the MCP
`restore_project` tool; data is kept. Then re-run the workflow.

## Rules for people and AI agents

1. Never run tests, seeds or scans against production. Use the staging guard; never weaken it.
2. Never copy production user data anywhere. Staging users are throwaway test accounts.
3. Never put secrets in code, logs, reports or chat. `NEXT_PUBLIC_*` values are public by design.
4. The secret-key client (`createAdminClient`) only after verifying the user, never with an id from
   the request; Semgrep enforces where it may be used.
5. Database changes: migration file → apply to **staging** → `npm run test:integration` → owner's
   approval → apply to production (after a manual run of the backup workflow). Keep a tested
   rollback SQL for each migration (Supabase Free has no point-in-time recovery).
6. New table or view: RLS on, grants explicit, then classify it in
   `tests/integration/security.integration.test.ts` (the inventory test fails until you do). Since
   P8 a new table or sequence gives `anon` and `authenticated` **no** rights by default, so the
   migration must `grant` exactly what visitors need (see `20261103120000_no_default_table_grants.sql`).
7. Workflows: `permissions: contents: read`, actions pinned to a commit SHA, no
   `pull_request_target`, production secrets only in scheduled production jobs.
8. Changes to production configuration (Vercel variables, firewall, Supabase Auth settings) need the
   owner's explicit approval each time; record the old value here first so it can be restored.

## Production change log

| Date       | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Old value / rollback                                                                                                                                                                                                                                                |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-11-03 | Staging project `cgccknslgivfghkdohuj` created; 22 migrations applied; security fingerprint identical to production                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Delete the project to undo (no production effect)                                                                                                                                                                                                                   |
| 2026-11-03 | **P1** (approved by the owner): the 7 Vercel variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `CRON_SECRET`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_OPERATOR_NAME`) now target Production only, values unchanged. New Preview-only variables point at staging (URL, publishable key, site URL, Turnstile test key, placeholder contact/operator). No secret key and no `CRON_SECRET` in Preview.                                                                                                                                                                                                                                                                                                                                                           | Old: each of the 7 targeted Production + Preview. Rollback: add `preview` back to their targets and delete the 6 Preview variables (no redeploy needed). Running production deployment `dpl_AW5gtQWEenyczJGW1m3Ncbq98LWc` unaffected; no runtime errors afterwards. |
| 2026-11-03 | **P3** (approved by the owner): `staging` fast-forwarded into `main` (e083ff1) → production deployment `dpl_7h6NBaZbSWBsmXk5T4MqmXS6tNro`. Ships F4 (session check in the proxy), F13 (catalog key validation), F16 (backup GCM tag length), the guard, tests and workflows. Verified: card page, Not found for hostile URLs, `/collection` → sign-in, security headers, no runtime errors; CI, Security and Staging tests green on `main`.                                                                                                                                                                                                                                                                                                                                                                                                | Rollback: Vercel Instant Rollback to `dpl_AW5gtQWEenyczJGW1m3Ncbq98LWc` (6dd2da6), then `git revert` on `main`.                                                                                                                                                     |
| 2026-11-03 | **P3b** (approved by the owner): `main` fast-forwarded to 2e85205 (ZAP active-scan cap, audit report) → production deployment `dpl_6gLRuAwaVKCTEWxV6kNnYMhjjBeC` (no app code changes). Verified: card page, `/collection` → sign-in, no runtime errors; CI and Security green on `main`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Rollback: Instant Rollback to `dpl_7h6NBaZbSWBsmXk5T4MqmXS6tNro`.                                                                                                                                                                                                   |
| 2026-11-03 | **P3c** (approved by the owner): `main` fast-forwarded to a47fb25 → production deployment `dpl_BgwvvixTJ5CXDVDm5Zi2WsS7QN8g`. Ships F17 (`Cross-Origin-Opener-Policy: same-origin`), F19 (sign-in, second step and sign-out end with a full page load, so signing in no longer takes two tries) and F20 (clearer confirmation on the account page). Verified: card page, Not found for hostile URLs, `/collection` → sign-in, all security headers incl. COOP, no runtime errors; CI, Security and Staging tests green on `main`.                                                                                                                                                                                                                                                                                                          | Rollback: Instant Rollback to `dpl_6gLRuAwaVKCTEWxV6kNnYMhjjBeC` (2e85205), then `git revert` on `main`.                                                                                                                                                            |
| 2026-11-03 | **P4 step 1** (approved by the owner): new Vercel variable `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (id `ECuCsSExPszGloRY`, plain, Production only) = the real site key verified on staging; `main` fast-forwarded to 168f104 (a test-only code change, needed because the ignore step skips rebuilding an unchanged commit) → production deployment `dpl_HDCLPUBUoGin8WaDoDm6mEfLLd87`. The widget now shows on the auth forms, but production Supabase does not check tokens yet (step 2, done by the owner). Verified: widget and the real key in the sign-in page, privacy page names Cloudflare, COOP and other headers, no runtime errors; CI and Security green on `main`.                                                                                                                                                                  | Old: no Turnstile variable in Production. Rollback: delete the variable and Instant Rollback to `dpl_BgwvvixTJ5CXDVDm5Zi2WsS7QN8g` (a47fb25). After step 2: disable CAPTCHA in production Supabase **first**, then remove the key.                                  |
| 2026-11-03 | **P4 step 2** (done by the owner in the Supabase dashboard): CAPTCHA protection on in production Auth with the real Turnstile secret. Verified: a sign-in without a token and one with a fake token are refused with `captcha_failed` (Cloudflare answers `invalid-input-response`, so the secret is accepted); no runtime errors; Staging tests green for 168f104 on `staging`. The owner then signed in and out, reset a password and changed a password on www.pokebok.com: all worked.                                                                                                                                                                                                                                                                                                                                                 | Old: CAPTCHA off. Rollback: switch CAPTCHA off in production Supabase (takes effect at once, no deploy); then the site key can stay or be removed.                                                                                                                  |
| 2026-11-03 | **P5 stage 1** (approved by the owner): Vercel Firewall custom rule `Auth rate limit (P5)` (id `rule_auth_rate_limit_p5_bvHL34`, firewall config version 4): POST to a path matching `^/(auth/\|account)`, fixed window 60 s, 20 requests per IP, action **log** (nothing blocked). Added in the dashboard because the Vercel connector has no firewall write access (403). Verified: active config contains only this new rule, everything else unchanged; sign-in page with CAPTCHA, card page, no runtime errors. Next: after a few days, read the firewall log; if no legitimate visitor hits it, switch the action to 429 (separate approval).                                                                                                                                                                                        | Old: no custom rules (config version 3). Rollback: switch the rule off or delete it in Firewall → Rules → Publish (immediate, no deploy).                                                                                                                           |
| 2026-11-03 | **P9** (approved by the owner): Vercel Deployment Checks (GitHub provider, Production only) require `check` (CI), `staging-rls` (Staging tests) and `static` (Security); confirmed available on Hobby. Auto-assign Custom Production Domains was already on. `main` fast-forwarded to e67a24b (security:config now fails if one of the three jobs is renamed or duplicated) → production deployment `dpl_GyLZjpj2UL5WK8PZm3mLtZbsUZxT`: Vercel listed all three as Required, they passed (1m 56s, 2m 25s, 1m 44s), and only then assigned the custom domains. Verified: sign-in page with CAPTCHA, card page, headers, no runtime errors. Not tested: a deliberately failing check on `main` (it would need a broken commit on the production branch); the hold-until-green order above is the evidence.                                   | Old: no Deployment Checks. Rollback: remove the checks under Settings → Build and Deployment → Deployment Checks (no deploy needed); in an emergency, Force Promote on the deployment page. Code: Instant Rollback to `dpl_HDCLPUBUoGin8WaDoDm6mEfLLd87`.           |
| 2026-11-03 | **P10** (approved by the owner): deleted the 7 leftover E2E test accounts in production (`e2e-<uuid>@example.com`, all created 2026-11-02, no role, no MFA) with one SQL statement guarded by their ids, the e2e email pattern and "not admin". Their 7 profiles and 7 sessions went with them (cascade); they had no collection or wishlist rows, and no other table references users. Backup taken first: "Backup user data" run #3 (artifact `pokebok-users-41667224675`, encrypted, kept 30 days). Verified: 3 accounts remain (the admin plus 2 created on 2026-11-03, untouched), no `@example.com` accounts, no orphaned profiles, sessions or identities, no runtime errors.                                                                                                                                                       | Old: 10 accounts, 7 of them test accounts. Rollback: restore from that backup artifact with the passphrase (`npm run backup:user-data -- --decrypt=<file>`; see "Backups" in `docs/decisions.md`, 008); the accounts were test data only.                           |
| 2026-11-03 | **P6** (approved by the owner): access token expiry (Supabase → Authentication → Sessions, `JWT_EXP`) lowered from 3600 s to **900 s** in production, after testing on staging: staging set to 120 s, then the new opt-in test `e2e/session-refresh.spec.ts` (`E2E_SESSION_REFRESH=130`) signed in, waited past expiry, and stayed signed in on the account page and the collection with a refreshed session cookie (passed); staging then set to 900 s too. Refresh-token reuse detection stays on (10 s interval). Verified in production: setting reads 900 after reload, no Auth errors, no runtime errors.                                                                                                                                                                                                                            | Old: 3600 s in both projects. Rollback: set Access token expiry back to 3600 in Authentication → Sessions (applies to new tokens at once, no deploy).                                                                                                               |
| 2026-11-03 | **P8** (approved by the owner): migration `no_default_table_grants` (repo file `20261103120000_no_default_table_grants.sql`, production history version 20261103160654): new tables and sequences in `public` created by `postgres` no longer give `anon`/`authenticated` any rights (F10). Tested on staging first: a probe table and serial sequence got no visitor rights while `service_role` kept its own; the rollback SQL restored the old defaults exactly and the migration was put back; `npm run test:integration` 70/70; advisors unchanged. Production: backup run #4 first (artifact `pokebok-users-41670453566`); afterwards the defaults match staging, the fingerprints of all existing table and column grants are identical to before, advisors unchanged (only F5 and F9), card and set pages load, no runtime errors. | Old: tables `anon=arwdm`, `authenticated=arwdm`; sequences `rwU`. Rollback: the two `grant` statements in the migration's header comment (tested on staging).                                                                                                       |
| 2026-11-03 | **P9 correction**: the Deployment Checks do **not** hold production deployments on this project. Evidence: `main` → 4350055 (docs, opt-in test, migration file; no app code; approved by the owner) built `dpl_3ZEHycDcYeKVXAZ66JUH917WXEfh`, ready at 1793722265425; www.pokebok.com pointed to it at 1793722265601, while `check`, `static` and `staging-rls` were all still running. The earlier P9 row drew the wrong conclusion (the checks were simply green by the time it was looked at). The same commit had passed all three on `staging` first (Staging tests #17), so nothing untested went live. Interim gate: the staging-first process (section above).                                                                                                                                                                     | Checks left configured (harmless). Next: a free gate that really holds (Deploy Hook) is proposed to the owner.                                                                                                                                                      |
