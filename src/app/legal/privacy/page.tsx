import type { Metadata } from "next";
import { contactEmail, operatorName } from "@/lib/legal";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="October 31, 2026">
      <h2>Summary</h2>
      <p>
        Pokébok is a non-commercial fan site. We collect only what is needed to keep your card collection and
        wishlist in your account. We do not sell personal data, show ads, or use analytics or tracking
        cookies.
      </p>

      <h2>Who is responsible</h2>
      <p>
        Pokébok is run by {operatorName() ?? "a private individual"} as a hobby project, who is the controller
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
          <strong>Profile:</strong> an optional display name.
        </li>
        <li>
          <strong>Collection and wishlist:</strong> which cards you marked, and when.
        </li>
        <li>
          <strong>Preferences:</strong> your light/dark theme choice, stored in a cookie in your browser only.
        </li>
      </ul>
      <p>Your collection and wishlist are private. No other user can see them.</p>

      <h2>Why (legal basis)</h2>
      <p>
        We process account, profile and collection data to provide the service you sign up for (performance of
        a contract, GDPR Art. 6(1)(b)). Security logs are kept to protect the service (legitimate interest,
        Art. 6(1)(f)).
      </p>

      <h2>Cookies</h2>
      <p>
        We use only strictly necessary cookies: a session cookie that keeps you signed in, and a theme cookie
        that remembers light or dark mode. No consent banner is needed for these, and we use no third-party
        tracking cookies.
      </p>

      <h2>Service providers</h2>
      <ul>
        <li>
          <strong>Supabase</strong> (database and authentication). Your data is stored in the London (UK)
          region. The UK has an EU adequacy decision.
        </li>
        <li>
          <strong>Vercel</strong> hosts the website and processes technical data such as IP addresses in
          server logs. Vercel is a US company; transfers are covered by the EU–US Data Privacy Framework and
          Standard Contractual Clauses.
        </li>
        <li>
          <strong>Cloudflare Turnstile</strong> checks that sign-up, sign-in and password-reset requests come
          from a person rather than a bot. On those pages only, it processes your IP address and browser
          signals. It sets no tracking cookies.
        </li>
        <li>
          <strong>TCGdex</strong> (assets.tcgdex.net) hosts the card images your browser loads. Like any
          website you load content from, it receives your IP address and browser information when images are
          requested.
        </li>
        <li>
          <strong>Email delivery</strong> for account confirmation and password resets.
        </li>
        <li>
          <strong>GitHub</strong> stores our weekly backups of account and collection data. Backups are
          encrypted before upload and cannot be read without our passphrase. They are deleted after 90 days.
        </li>
      </ul>

      <h2>Your rights</h2>
      <p>
        You can see and change your data in your account, download all of it as a file (Account → Export my
        data), and delete your account at any time (Account → Delete account). Deleting your account
        permanently removes your profile, collection and wishlist. You may also contact us with questions or
        to exercise your other GDPR rights, and you can complain to your data protection authority (in Sweden:
        Integritetsskyddsmyndigheten, IMY).
      </p>

      <h2>Retention</h2>
      <p>
        Data is kept while your account exists and deleted when you delete your account. Encrypted backups
        that still contain it expire within 90 days.
      </p>
    </LegalPage>
  );
}
