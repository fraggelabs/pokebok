import type { Metadata } from "next";
import { contactEmail, operatorName } from "@/lib/legal";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="October 31, 2026">
      <h2>Summary</h2>
      <p>
        PokeBok is a non-commercial fan site. We collect only what is needed to keep your card collection and
        wishlist in your account. We do not sell personal data, show ads, or use analytics or tracking
        cookies.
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
          <strong>Profile:</strong> an optional display name.
        </li>
        <li>
          <strong>Two-step verification:</strong> if you turn it on, the key your authenticator app uses,
          stored by our authentication provider so it can check your codes.
        </li>
        <li>
          <strong>Collection and wishlist:</strong> which cards you marked, and when.
        </li>
        <li>
          <strong>Preferences:</strong> your light/dark theme choice, stored in a cookie in your browser only.
        </li>
        <li>
          <strong>Technical data:</strong> IP address and browser details in short-lived server and security
          logs.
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
        a contract, GDPR Art. 6(1)(b)). Logs and bot checks protect the service against abuse (legitimate
        interest, Art. 6(1)(f)).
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

      <h2>Service providers</h2>
      <p>These companies process data on our behalf, under data processing agreements:</p>
      <ul>
        <li>
          <strong>Supabase</strong> (database and authentication). Your data is stored in the London (UK)
          region; the UK has an EU adequacy decision. Supabase Inc. is a US company, and any access from
          outside the EU/UK is covered by Standard Contractual Clauses.
        </li>
        <li>
          <strong>Vercel</strong> hosts the website and processes technical data such as IP addresses in
          short-lived server logs. Vercel is a US company; transfers are covered by the EU–US Data Privacy
          Framework and Standard Contractual Clauses.
        </li>
        <li>
          <strong>Resend</strong> sends account emails (confirmation, password reset, email change). It
          processes your email address and the message, sent from its EU (Ireland) region. Resend is a US
          company; transfers are covered by Standard Contractual Clauses and the EU–US Data Privacy Framework.
        </li>
        <li>
          <strong>Cloudflare Turnstile</strong> checks that sign-up, sign-in and password-reset requests come
          from a person rather than a bot. On those pages only, it processes your IP address and browser
          signals. It sets no tracking cookies. Cloudflare is a US company covered by the EU–US Data Privacy
          Framework.
        </li>
        <li>
          <strong>TCGdex</strong> (assets.tcgdex.net) hosts the card images your browser loads. Like any
          website you load content from, it receives your IP address and browser information when images are
          requested.
        </li>
        <li>
          <strong>GitHub</strong> stores our weekly backups of account and collection data. Backups are
          encrypted before upload and cannot be read without our passphrase. They are deleted after 30 days.
        </li>
      </ul>

      <h2>Your rights</h2>
      <p>
        You can see and change your data in your account, download all of it as a file (Account → Export my
        data), and delete your account at any time (Account → Delete account). Deleting your account
        permanently removes your profile, collection and wishlist. You may also contact us with questions or
        to exercise your other GDPR rights (access, rectification, erasure, restriction, portability and
        objection), and you can complain to your data protection authority (in Sweden:
        Integritetsskyddsmyndigheten, IMY).
      </p>

      <h2>Retention</h2>
      <p>
        Account data is kept while your account exists and deleted when you delete your account. Encrypted
        backups that still contain it expire within 30 days. Server logs are kept for a short time only, as
        set by our hosting providers.
      </p>

      <h2>Security and incidents</h2>
      <p>
        Data is encrypted in transit and at rest with our providers, and passwords are never stored in plain
        text. If a personal data breach puts your rights at risk, we will report it to IMY within 72 hours and
        inform affected users without undue delay.
      </p>

      <h2>Changes</h2>
      <p>
        We will update this policy when our data handling changes. The date above shows the latest version;
        significant changes are also announced to account holders by email.
      </p>
    </LegalPage>
  );
}
