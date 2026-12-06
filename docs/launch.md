# Launch checklist

Steps that need the owner's own accounts. Everything costs nothing except the domain.
Do them in this order; each step says how to check it worked.

Secrets (the Supabase secret key, `CRON_SECRET`, `BACKUP_PASSPHRASE`) are copied from `.env.local`
straight into the service's settings page. Never paste them into chat, issues or commits.

## 1. GitHub (public app repo + private ops repo)

1. Push the app code to a repository named `pokebok` on github.com.
   Add only the **staging** secrets (`STAGING_SUPABASE_URL`, `STAGING_SUPABASE_PUBLISHABLE_KEY`,
   `STAGING_SUPABASE_SECRET_KEY`) under Settings → Secrets and variables → Actions. Never store
   production secrets or user-data backups in a public repository.
2. Create a separate **private** repository (`pokebok-ops`) for scheduled production jobs
   (`backup.yml`, `prices.yml`) and internal operations logs. Add three production secrets there
   from `.env.local`: `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `BACKUP_PASSPHRASE`.
3. In the private ops repo, go to Actions → "Backup user data" → **Run workflow**.
   ✓ The run is green and stores an encrypted backup artifact privately for 30 days.

Keeping scheduled production jobs in a private repository both protects backup artifacts and avoids
GitHub's 60-day auto-pause rule for scheduled workflows on public repositories.

## 2. Vercel (Hobby, free for non-commercial sites)

1. Sign up at vercel.com with the GitHub account; choose **Hobby**.
2. Add New → Project → import `pokebok`. Framework is detected (Next.js).
3. Environment variables (Production), from `.env.local` unless noted:

   | Name                                   | Value                                               |
   | -------------------------------------- | --------------------------------------------------- |
   | `NEXT_PUBLIC_SUPABASE_URL`             | from `.env.local`                                   |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | from `.env.local`                                   |
   | `SUPABASE_SECRET_KEY`                  | from `.env.local` (mark as **Sensitive**)           |
   | `CRON_SECRET`                          | from `.env.local` (Sensitive)                       |
   | `NEXT_PUBLIC_SITE_URL`                 | `https://<your domain>` (no trailing slash)         |
   | `NEXT_PUBLIC_CONTACT_EMAIL`            | the address shown in the Privacy Policy             |
   | `NEXT_PUBLIC_OPERATOR_NAME`            | your name as shown in the Privacy Policy (optional) |
   | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`       | step 5; leave empty for the first deploy            |

4. Deploy. ✓ The `*.vercel.app` address shows the site with card images.
5. Settings → Cron Jobs shows `/api/cron/daily` at 04:00 UTC. After the next morning, Logs show a 200 response.

## 3. Domain

1. Buy the domain (any registrar; about 150 kr/year).
2. Vercel → Project → Settings → Domains → add it and set the DNS records Vercel shows.
   ✓ `https://<domain>` loads with a padlock. Vercel issues the certificate automatically.
3. If `NEXT_PUBLIC_SITE_URL` changed, redeploy (public variables are built into the site).

## 4. Supabase Auth settings

Dashboard → Authentication:

1. **URL Configuration**: Site URL = `https://<domain>`. Redirect URLs: `https://<domain>/**`
   (keep `http://localhost:3000/**` for development).
2. **Emails → SMTP Settings**: the built-in sender allows only a few emails per hour and is for testing.
   Create a free account at Resend (100 emails/day) or Brevo (300/day), verify the domain with the DNS
   records they give, and enter their SMTP host, port, user and password here. Sender: `no-reply@<domain>`.
3. ✓ Register an account on the live site. The confirmation email arrives, the link signs you in.
4. Make yourself admin from your computer: `npm run set-admin -- --email=<your address>`, then sign out and in.

## 5. CAPTCHA (Cloudflare Turnstile, free)

1. Cloudflare dashboard (free account) → Turnstile → Add widget → domain `<domain>`, mode **Managed**.
2. Copy the **site key** to Vercel as `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and redeploy.
3. Supabase → Authentication → Attack Protection → enable CAPTCHA, provider **Turnstile**, paste the **secret key**.
   Do 2 and 3 together: with only 3, nobody can sign in; with only 2, the check is shown but not enforced.
4. ✓ Sign out, sign in again: a small "Verify you are human" box appears and sign-in works.

## 6. Before announcing the site

- [ ] Read the Privacy Policy and Terms (`/legal/privacy`, `/legal/terms`); have them reviewed if you can.
      Then remove the "Draft" notice in `src/app/legal/legal-page.tsx`.
- [ ] Name the email provider in the Privacy Policy ("Email delivery" item).
- [ ] Review the pending AI tags at `/admin/review`.
- [ ] Try the site on your own phone: holo effect when dragging across a card, scrolling, sign-in.
- [ ] Optional: Google sign-in (needs a Google Cloud OAuth client; add Google to the Privacy Policy).

## Afterwards (nothing to do unless something breaks)

- Daily at 04:00 UTC the cron imports new sets from TCGdex; the database activity also keeps the free
  Supabase project from pausing. Vercel → Logs shows each run.
- Sundays the backup workflow stores an encrypted backup for 30 days. GitHub emails you if a run fails.
- Restore: see "Backups" in [decisions.md](decisions.md) (008).
