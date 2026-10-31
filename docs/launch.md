# Launch checklist

Steps that need the owner's own accounts. Everything costs nothing except the domain.
Do them in this order; each step says how to check it worked.

Secrets (the Supabase secret key, `CRON_SECRET`, `BACKUP_PASSPHRASE`) are copied from `.env.local`
straight into the service's settings page. Never paste them into chat, issues or commits.

## 1. GitHub (private repository)

1. Create a **private** repository named `pokebok` on github.com (no README, no .gitignore).
2. Push the code: `git remote add origin https://github.com/<you>/pokebok.git` then `git push -u origin main`.
3. Repository → Settings → Secrets and variables → Actions → add three secrets from `.env.local`:
   `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `BACKUP_PASSPHRASE`.
4. Actions tab → "Backup user data" → **Run workflow**.
   ✓ The run is green and has a `pokebok-users-…` artifact. The "CI" workflow is green too.

Keep the repository private: GitHub pauses scheduled workflows in public repositories after 60 days without commits.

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
- Sundays the backup workflow stores an encrypted backup for 90 days. GitHub emails you if a run fails.
- Restore: see "Backups" in [decisions.md](decisions.md) (008).
