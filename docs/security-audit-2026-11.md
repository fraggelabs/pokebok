# Security audit, November 2026

Status: tests executed 2026-11-03; production changes P3 to P10 await the owner's approval.
No secrets appear in this report. How to run everything again: `docs/security.md`.

## 1. Executive summary

In testing, the application's core protections hold up well: every table
has Row Level Security, grants are column-level where users write, two-step verification is
enforced in the database, and the admin role cannot be self-assigned. The most significant issues
found are configuration and process issues around the platform, not in the application code:

- **F1 (High, fixed by P1):** Vercel Preview deployments would have received the production
  database secret key.
- **F2 (Medium, fixed in code; cleanup pending approval):** the test suites created and deleted
  test users in the production database; 7 of the 9 production accounts are leftover test users.
- **F4 (Medium, site fixed in code):** a signed-out session kept opening personal pages for up to an hour.
- **F3 (Medium, open):** brute-force/credential-stuffing protection on sign-in is weaker than it
  looks: CAPTCHA is not active in production and Supabase rate-limits server-side sign-ins by the
  server's IP, not the visitor's.

The site is not claimed to be free of vulnerabilities. An independent penetration test is
recommended before wider marketing (section 7).

## 2. Architecture and environment

- **Frontend/backend:** Next.js 16.4 (App Router, Cache Components, Server Functions), React 19,
  Tailwind 4, hosted on Vercel (Hobby, region lhr1). Route handlers: `/auth/callback`,
  `/account/export`, `/api/cron/daily` (Bearer `CRON_SECRET`, constant-time compare).
- **Database/auth:** Supabase (Free, eu-west-2), Postgres 17, Supabase Auth (email + password,
  email confirmation, optional TOTP two-step verification; admins must use it). No storage
  buckets. No Edge Functions. External data: TCGdex (read-only), ECB rates, Cloudflare Turnstile.
- **Clients:** publishable key in the browser and for Server Components (RLS applies); secret key
  only in `src/lib/supabase/admin.ts` (`server-only`), used for account deletion and the cron
  import; scripts and two scheduled GitHub workflows (backup, prices).
- **Security headers:** CSP (no nonces, documented trade-off for prerendering), HSTS 2 years,
  X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy; `x-powered-by` off.
- **Vercel firewall:** on; bot protection = challenge; AI crawlers denied; OWASP core rules in
  log-only mode; no custom rules; Vercel Authentication on all deployments except custom domains.
- **GitHub:** private repository `fragge1337/pokebok` (GitHub Free). CI on push/PR.

**Staging (new):** Supabase project `cgccknslgivfghkdohuj` (Free, eu-west-2, 0 cost confirmed),
all 22 migrations applied. A fingerprint of every table, view, policy, function body, function
privilege and column grant is **identical** to production (94 objects, md5
`bb51e13c77f366ba656deace61bd4e60` on both). Staging Auth verified by behaviour: email confirmation
required, password rules enforced (`weak_password`), CAPTCHA on (`captcha_failed` without a token),
Cloudflare test secret accepts test tokens.

**Isolation checks (2026-11-03):**

| #   | Check                                                                                                                        | Result                                                                                                                                                                                                                                                 |
| --- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Vercel variables: production values only in Production; Preview only staging values; no secret key or cron secret in Preview | ✓ verified via Vercel API (metadata only)                                                                                                                                                                                                              |
| 2   | Production deployment and runtime unaffected by P1                                                                           | ✓ same deployment, no runtime errors in the following hour                                                                                                                                                                                             |
| 3   | Tests refuse production / unknown projects / missing keys                                                                    | ✓ executed: each run aborted before any test (`StagingGuardError`)                                                                                                                                                                                     |
| 4   | Staging keys accepted by staging                                                                                             | ✓ `npm run staging:check`                                                                                                                                                                                                                              |
| 5   | Staging preview deployment uses only staging                                                                                 | ✓ preview `dpl_58QahLc1Kv3SrSLGrgNfJD8L4Hkv` (branch `staging`): its build sent 1,658 requests to the **staging** API (Amazon/IAD, where Vercel builds), starting 18 s after the deployment was created; Preview has no production variables (check 1) |
| 6   | External side effects                                                                                                        | ✓ by design: TCGdex read-only, cron only on Production, Turnstile test keys, no webhooks, staging email limited to org members, test users pre-confirmed                                                                                               |

## 3. Vulnerability findings

| #   | Finding                                                                                                                                                                                                                                                                                                                                                                                                                  | Type                                                           | Severity | Status                                                                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | Preview deployments received production `SUPABASE_SECRET_KEY` and `CRON_SECRET` (all variables targeted Production + Preview). Any branch build would have run with full database access to production. Mitigated by Vercel Authentication on previews and a private repo; no preview deployment existed at the time.                                                                                                    | Confirmed (configuration)                                      | High     | **Fixed** (P1, 2026-11-03)                                                                                                                                                                                |
| F2  | Integration and E2E tests created and deleted users in the production database; failed cleanups left 7 test accounts (`@example.com`) among 9 production users.                                                                                                                                                                                                                                                          | Confirmed                                                      | Medium   | Fixed in code (staging guard). Cleanup of the 7 accounts: _pending approval_                                                                                                                              |
| F3  | Sign-in brute force: Turnstile not configured in production; sign-in runs as a Server Function, so Supabase sees Vercel's IP (documented: server-side clients are rate-limited by the server's address unless `Sb-Forwarded-For` is used with a secret key). Effects: per-visitor limits do not apply through the site, and one attacker can exhaust the shared limit (login denial for others). No WAF rate-limit rule. | Confirmed by documentation and code; not load-tested on Vercel | Medium   | Open: P4 (Turnstile), P5 (WAF rate limit)                                                                                                                                                                 |
| F4  | A session signed out (or a copied cookie) kept working until its access token expired (1 h): the site checked tokens locally (`getClaims`), and the database API accepts any unexpired token. Measured on staging: after sign-out, copied cookies still opened `/account`; the database API answered HTTP 200 with the old token, while the Auth server rejected it.                                                     | Confirmed                                                      | Medium   | Site: **fixed in code** (proxy verifies sessions with the Auth server on personal routes; regression test), staging-verified, not yet in production (P3). Database API: open, P6 (shorter token lifetime) |
| F5  | Leaked-password protection (HaveIBeenPwned) off; requires Supabase Pro. Strong password rules (10+, mixed classes) are enforced.                                                                                                                                                                                                                                                                                         | Confirmed                                                      | Low      | Accepted (cost)                                                                                                                                                                                           |
| F6  | No SAST, secret scanning, dependency gate or required checks before production.                                                                                                                                                                                                                                                                                                                                          | Confirmed (process)                                            | Medium   | Fixed in code (workflows); Deployment Checks: _pending P9_                                                                                                                                                |
| F7  | CSP allows `'unsafe-inline'` scripts (prerendering trade-off). React escaping and the absence of raw HTML (except one fixed script, enforced by Semgrep) limit XSS.                                                                                                                                                                                                                                                      | Confirmed (design)                                             | Low      | Accepted, documented                                                                                                                                                                                      |
| F8  | Vercel OWASP core rules in log-only mode.                                                                                                                                                                                                                                                                                                                                                                                | Confirmed                                                      | Low      | Open: P7 after reviewing logs                                                                                                                                                                             |
| F9  | `import_runs` has RLS without policies (intentionally private).                                                                                                                                                                                                                                                                                                                                                          | Info                                                           | —        | No change                                                                                                                                                                                                 |
| F10 | Supabase still grants new tables to `anon`/`authenticated` by default (only functions were revoked). A future table created without RLS would be exposed. Covered by the new inventory test; a migration revoking the default table grants would add defence in depth.                                                                                                                                                   | Potential risk                                                 | Low      | Proposal (P8)                                                                                                                                                                                             |
| F11 | `more_themes` migration (data only) is not in production's migration history (applied outside the migration tool).                                                                                                                                                                                                                                                                                                       | Confirmed (process)                                            | Info     | Documented                                                                                                                                                                                                |
| F12 | Supabase auth cookies are readable by JavaScript (Supabase SSR design), so an XSS could read a session.                                                                                                                                                                                                                                                                                                                  | Potential risk                                                 | Low      | Accepted; XSS controls above                                                                                                                                                                              |
| F13 | Card, set, illustrator and Pokémon URLs with SQL- or script-like text (e.g. `/cards/' or 1=1--`) reached the database API, whose own firewall (Cloudflare) blocked them; the app then showed an error page instead of “Not found”. No injection was possible (the API parameterises everything), but it was an error-handling and log-noise issue.                                                                       | Confirmed                                                      | Low      | **Fixed in code** (ids and slugs validated before any query; unit + E2E regression tests), staging-verified, not yet in production (P3)                                                                   |
| F14 | “Not found” pages (missing cards, admin pages for non-admins) answer HTTP 200, because pages stream before the lookup finishes. The content is correct and reveals nothing (verified).                                                                                                                                                                                                                                   | Confirmed                                                      | Info     | Documented (SEO/monitoring only)                                                                                                                                                                          |
| F15 | The older integration tests had silently broken on 2026-11-01 (new password rules; admins need two-step verification) because nothing ran them. The database was right to refuse; the tests were wrong.                                                                                                                                                                                                                  | Confirmed (process)                                            | Low      | **Fixed**: tests repaired and now run in CI (`staging-rls`)                                                                                                                                               |
| F16 | Backup decryption did not fix the AES-GCM authentication-tag length, so a truncated (forgeable) tag could in principle be accepted. Found by Semgrep in CI. Only affects the encrypted backup files.                                                                                                                                                                                                                     | Confirmed                                                      | Low      | **Fixed** (tag length fixed at 16 bytes both ways; truncated files refused; unit test)                                                                                                                    |

_Reproduction: each confirmed finding has an automated test that reproduces it (section 4)._

## 4. Test execution results

All results below were actually executed on 2026-11-03. Database tests ran against **staging
only** (guarded); nothing intrusive ran against production.

**Passed**

| Test                                                                                                                                                                                                | Result                                                                                                                                                          | Evidence                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Unit tests (incl. staging guard 23, config rules 3, catalog keys, session check)                                                                                                                    | ✓ 140/140                                                                                                                                                       | `npm run check`            |
| Lint, typecheck, formatting                                                                                                                                                                         | ✓                                                                                                                                                               | `npm run check`            |
| Repository security rules                                                                                                                                                                           | ✓                                                                                                                                                               | `npm run security:config`  |
| Gitleaks, full git history (84 commits)                                                                                                                                                             | ✓ no leaks                                                                                                                                                      | gitleaks 8.30.1            |
| Gitleaks, working tree                                                                                                                                                                              | 37 hits, all in untracked files (`.env.local`, `.next/` build output), none tracked; the hit in public `.next/static` is the publishable key (public by design) | gitleaks 8.30.1            |
| npm audit, production dependencies                                                                                                                                                                  | ✓ 0 (16 moderate in dev-only tools)                                                                                                                             | `npm audit`                |
| Production database review (read-only SQL): RLS, policies, grants, functions, security definer, search_path                                                                                         | ✓ RLS on all 20 tables; no storage buckets; definer functions pin `search_path` and are not callable by users                                                   | Supabase MCP               |
| Staging/production schema equivalence                                                                                                                                                               | ✓ identical fingerprint (94 objects)                                                                                                                            | Supabase MCP               |
| Integration tests against staging (43 new security tests: API inventory, anonymous access, IDOR/BOLA, mass assignment, privilege escalation, MFA, sessions, forged tokens; 27 older tests repaired) | ✓ 70/70                                                                                                                                                         | `npm run test:integration` |
| Playwright, whole suite, desktop + mobile, local production build wired to staging (incl. 18 security tests per device)                                                                             | ✓ 191 passed, 0 failed                                                                                                                                          | `npx playwright test`      |

**GitHub Actions, branch `staging` (commit cda6182)**

| Workflow / job                                                             | Result                                                                                                                                                                            |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CI                                                                         | ✓ passed                                                                                                                                                                          |
| Security: repository rules, npm audit (0), Gitleaks (85 commits, no leaks) | ✓ passed                                                                                                                                                                          |
| Security: Semgrep (OWASP Top 10, Next.js, TypeScript, secrets, own rules)  | ✗ 4 findings, job failed as designed: staging secrets at workflow level (3, in the new workflow) and F16. Both fixed in commit 0bf1a6b; re-run on 0bf1a6b: ✓ passed (no findings) |
| Staging tests: staging-rls (guard + 70 integration tests)                  | ✓ 70/70, guard confirmed staging project                                                                                                                                          |
| Staging tests: staging-e2e (18 security tests)                             | ✓ 18/18                                                                                                                                                                           |
| Re-run on 0bf1a6b: CI, Security, Staging tests                             | ✓ all passed                                                                                                                                                                      |
| Staging tests: zap                                                         | Not run (weekly/manual only)                                                                                                                                                      |

**Failed (before the fixes) and what they proved**

| Test                                       | Outcome                                                                                                                          | Finding                                                                                  |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Copied session after sign-out (Playwright) | Opened `/account`                                                                                                                | F4 confirmed → fixed, now passes                                                         |
| Odd URL input (Playwright)                 | Error page instead of Not found                                                                                                  | F13 confirmed → fixed, now passes                                                        |
| Admin pages for regular users (Playwright) | HTTP 200 (content correct)                                                                                                       | F14 (info); test checks content                                                          |
| 4 older integration tests                  | Broken since 2026-11-01                                                                                                          | F15 → repaired                                                                           |
| 15 Playwright tests in the first full run  | CAPTCHA widget never lets the network go idle; Supabase's per-IP auth rate limit tripped by 8 parallel workers; no prices seeded | Test environment only; fixed (settle helper, 4 workers locally / 2 in CI, prices seeded) |

**Skipped (by design)**: 41 Playwright tests that apply to one device type only (e.g. accessibility
on desktop, touch effects on mobile).

**Not executed yet**

| Test                                                             | Why                                                                                                  | When                                                                  |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| OWASP ZAP baseline + active scan                                 | Needs Docker; runs in `staging-tests.yml`                                                            | First weekly/manual run after the push and the staging GitHub secrets |
| Isolation check 5 (preview bundle contains only the staging ref) | No staging preview deployment yet                                                                    | First push of branch `staging`                                        |
| Rate-limit/brute-force measurement on Vercel (F3)                | Would need traffic through the real Vercel edge; F3 is confirmed from documentation and code instead | Optional, after P4/P5                                                 |
| Real Turnstile widget end-to-end                                 | Needs the owner's Cloudflare site key                                                                | Before P4                                                             |

**Areas not covered by automated testing**: Supabase dashboard settings beyond what behaviour shows
(checked by hand), email templates and deliverability, account security of the owner's GitHub,
Vercel, Supabase and Cloudflare accounts, denial-of-service resilience (not tested by design),
business-logic abuse beyond the tested paths.

## 5. Remediation summary

| Finding   | Change                                                                                                                        | Files                                                                                                                       | Regression test                              | Verified                                      |
| --------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | --------------------------------------------- |
| F1        | Vercel variables split: Production only; Preview → staging (P1)                                                               | Vercel project settings                                                                                                     | — (manual API check)                         | ✓ Vercel API                                  |
| F2        | Fail-closed staging guard for every database test; tests moved to staging                                                     | `tests/guard/*`, `playwright.config.ts`, `vitest.integration.config.mts`, `e2e/helpers/test-user.ts`, `tests/integration/*` | guard unit tests (23), `check-config`        | ✓ runs aborted for production/unknown/missing |
| F4 (site) | Proxy verifies sessions with the Auth server on personal routes and drops dead sessions                                       | `src/lib/supabase/proxy.ts`                                                                                                 | `proxy.test.ts`, Playwright "copied session" | ✓ staging                                     |
| F6        | Security workflow (config rules, npm audit, Gitleaks, Semgrep), staging test workflow (RLS, E2E, ZAP), actions pinned to SHAs | `.github/workflows/*`, `.semgrep.yml`, `.gitleaks.toml`, `scripts/security/*`                                               | `check-config.test.ts`                       | Locally ✓; in GitHub after push               |
| F13       | Catalog ids and slugs validated before any query                                                                              | `src/lib/catalog/keys.ts`, `src/lib/catalog/queries.ts`                                                                     | `keys.test.ts`, Playwright "odd input"       | ✓ staging                                     |
| F15       | Older integration tests repaired (password rules, admin aal2, tag-based recommendations)                                      | `tests/integration/*`                                                                                                       | themselves                                   | ✓ 70/70                                       |
| Tests     | CAPTCHA-aware waits; Turnstile test keys in E2E                                                                               | `e2e/helpers/settled.ts`, `src/components/auth/turnstile.tsx` (`data-captcha`)                                              | whole suite                                  | ✓ 191/191                                     |

The code fixes for F4 and F13 are **not in production yet**; they ship with P3 after approval.

## 6. Continuous security protection

See `docs/security.md` (environments, guard, workflows, how to run, rules for agents, production
change log). Maintenance: watch the weekly runs; update a dependency when npm audit or a Dependabot
alert fails; restore staging if Supabase pauses it; the inventory test fails after any migration
that adds a table or function until it is classified.

## 7. Remaining risks and next steps (prioritised)

1. **F3 brute force**: P4 Turnstile in production (real widget tested on staging first), P5 WAF
   rate-limit rule on POST `/auth/*` and `/account` (log first, then 429).
2. **Ship the code fixes**: P3 (push, checks green, then production).
3. **F4 database API**: P6 shorter access-token lifetime (e.g. 15–30 min) limits a stolen token's
   reach; the site path is fixed in code.
4. **P9 Deployment Checks**, so untested code cannot reach production.
5. **F2 cleanup**: delete the 7 leftover `@example.com` test accounts in production (P10).
6. **F10**: optional migration revoking default table grants (P8).
7. **F8**: review firewall logs, then switch the OWASP rules for SQLi/XSS to deny (P7).
8. **Account security outside the code**: two-factor authentication on the owner's GitHub, Vercel,
   Supabase and Cloudflare accounts (the most likely real-world path to a takeover).
9. **Independent penetration test** before wider marketing. Automated tests cannot replace a human
   reviewer, and this report does not claim the site is free of vulnerabilities.
