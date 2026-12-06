import type { Metadata } from "next";
import { contactEmail, operatorName } from "@/lib/legal";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = { title: "Privacy Policy" };

// Cloudflare Turnstile is only used when it is configured, and the policy only names it then.
const usesTurnstile = () => !!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="November 14, 2026">
      <h2>Summary</h2>
      <p>
        PokeBok is a non-commercial fan site. We collect only what is needed to keep your card collection and
        wishlist in your account, plus anonymous visit counts without cookies. We do not sell personal data,
        show ads, or use tracking cookies.
      </p>

      <h2>Who is responsible</h2>
      <p>
        PokeBok is run by {operatorName() ?? "a private individual"} as a hobby project, who is the controller
        of your personal data.{" "}
        {contactEmail() ? (
          <>
            Contact: <a href={`mailto:${contactEmail()}`}>{contactEmail()}</a>.
          </>
        ) : (
          "A contact address will be published here before launch."
        )}
      </p>

      <h2>What we store</h2>
      <ul>
        <li>
          <strong>Account:</strong> your email address and a securely hashed password (managed by our
          authentication provider), plus sign-in timestamps.
        </li>
        <li>
          <strong>Sign-in sessions:</strong> for each device you are signed in on, our authentication provider
          keeps the IP address and browser the session started from, until you sign out or delete your
          account. Sessions do not expire by themselves. It is used to keep you signed in and to protect your
          account.
        </li>
        <li>
          <strong>Profile:</strong> an optional display name, and the currency you choose for estimated card
          values.
        </li>
        <li>
          <strong>Two-step verification:</strong> if you turn it on, the key your authenticator app uses,
          stored by our authentication provider so it can check your codes.
        </li>
        <li>
          <strong>Collection and wishlist:</strong> which cards you marked, and when. We use them to show your
          lists and to suggest cards you might like.
        </li>
        <li>
          <strong>Preferences:</strong> your light/dark theme choice, stored in a cookie in your browser only.
        </li>
        <li>
          <strong>Technical data:</strong> IP address and browser details in short-lived server and security
          logs kept by our hosting and database providers. Our own code does not log them.
        </li>
        <li>
          <strong>Visit counts:</strong> when a page loads, Vercel Web Analytics records the page&apos;s
          address (without anything after a &ldquo;?&rdquo;), the site you came from (its name only), your
          country, and your device type, operating system and browser. It sets no cookies and stores nothing
          on your device. To count visitors, Vercel uses a hash of your request that changes every day, so a
          visit can&apos;t be linked to you or to your visits on other days. We only see totals.
        </li>
      </ul>
      <p>
        Your collection and wishlist are private. No other user can see them. Access is restricted in the
        database itself; only the site&apos;s administrator has technical access, used for running the
        service.
      </p>

      <h2>Why (legal basis)</h2>
      <p>
        We process account, profile and collection data to provide the service you sign up for (performance of
        a contract, GDPR Art. 6(1)(b)). Session details, logs and abuse protection keep your account and the
        service safe (legitimate interest, Art. 6(1)(f)). Anonymous visit counts show which pages are used, so
        we know what to improve (legitimate interest, Art. 6(1)(f)).
      </p>

      <h2>Children</h2>
      <p>
        You must be at least 13 years old to create an account. If we learn that an account belongs to a
        younger child, we delete it.
      </p>

      <h2>Cookies</h2>
      <p>
        We use only strictly necessary cookies: a session cookie that keeps you signed in, and a theme cookie
        that remembers light or dark mode. No consent banner is needed for these, and we use no third-party
        tracking cookies.
      </p>
      <p>
        When you are signed in, your browser also keeps your latest &ldquo;Cards you might like&rdquo; in its
        local storage (only card ids and names, under your account&apos;s id), so they appear straight away on
        your next visit. It never leaves your device, and it is cleared when no one is signed in there. Your
        currency choice is saved in your profile, not in your browser.
      </p>

      <h2>Service providers</h2>
      <p>We use these service providers:</p>
      <ul>
        <li>
          <strong>Supabase</strong> (database and authentication). Your data is stored in the London (UK)
          region; the UK has an EU adequacy decision. Supabase is based outside the EU, and any access from
          outside the EU/UK is covered by the Standard Contractual Clauses in its data processing addendum.
        </li>
        <li>
          <strong>Vercel</strong> hosts the website and counts visits anonymously (Web Analytics, described
          above). The site&apos;s server code runs in its London (UK) region, next to our database; pages and
          files are delivered from the Vercel location nearest to you. It processes technical data such as IP
          addresses in short-lived server logs. Vercel is a US company, so this data may be processed in the
          US.
        </li>
        <li>
          <strong>Resend</strong> sends account emails (confirmation, password reset, email change). It
          processes your email address and the message, sent from its EU (Ireland) region. Resend is a US
          company, so this data may be processed in the US.
        </li>
        {usesTurnstile() && (
          <li>
            <strong>Cloudflare Turnstile</strong> checks that sign-up, sign-in and password-reset requests,
            and changes to your account, come from a person rather than a bot. Only on pages with those forms,
            it processes your IP address and browser signals. It sets no tracking cookies. Cloudflare is a US
            company covered by the EU–US Data Privacy Framework.
          </li>
        )}
        <li>
          <strong>GitHub</strong> stores our weekly backups of account and collection data in a private
          repository. Backups are encrypted before upload and cannot be read without our passphrase. They are
          deleted after 30 days. GitHub is a US company, so these encrypted backups may be stored in the US.
        </li>
      </ul>
      <p>
        Card images and set logos come from the community project TCGdex, which is not one of our service
        providers. Your browser loads them from pokebok.com: our hosting provider Vercel fetches each image
        from TCGdex once and keeps a copy, so your browser does not contact TCGdex.
      </p>

      <h2>Your rights</h2>
      <p>
        You can see and change your data in your account, download your account details, profile, collection
        and wishlist as a file (Account → Export my data), and delete your account at any time (Account →
        Delete account). Deleting your account permanently removes your account, email address, profile,
        collection and wishlist. You may also contact us with questions or to exercise your other GDPR rights
        (access, rectification, erasure, restriction, portability and objection), and you can complain to your
        data protection authority (in Sweden: Integritetsskyddsmyndigheten, IMY).
      </p>

      <h2>Retention</h2>
      <p>
        Account data is kept while your account exists and deleted when you delete your account. Encrypted
        backups that still contain it expire within 30 days. Session details are removed when you sign out or
        delete your account. Server logs are kept for a short time only, as set by our hosting providers.
        Anonymous visit counts are kept by Vercel for as long as its analytics plan allows.
      </p>

      <h2>Security and incidents</h2>
      <p>
        Data is encrypted in transit and at rest with our providers, and passwords are never stored in plain
        text. You can turn on two-step verification with an authenticator app (Account → Two-step
        verification). Changing your email or password, or deleting your account, needs your current password,
        or a code from your app if two-step verification is on. If a personal data breach puts your rights at
        risk, we will report it to IMY within 72 hours and inform affected users without undue delay.
      </p>

      <h2>Changes</h2>
      <p>
        We will update this policy when our data handling changes. The date above shows the latest version.
      </p>
    </LegalPage>
  );
}
