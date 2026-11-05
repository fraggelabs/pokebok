import type { Metadata } from "next";
import Link from "next/link";
import { contactEmail } from "@/lib/legal";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = { title: "Terms of Service" };

export default function TermsPage() {
  const email = contactEmail();
  return (
    <LegalPage title="Terms of Service" updated="November 5, 2026">
      <h2>The service</h2>
      <p>
        PokeBok is a free, non-commercial fan site for browsing the English Pokémon card catalog by set,
        theme, illustrator and Pokémon, and for keeping a personal collection list and wishlist. It is not a
        marketplace and does not sell cards. By creating an account you accept these terms.
      </p>
      <p>
        Card pages can link to the same card on Cardmarket. PokeBok is not paid for these links. Anything you
        buy there is between you and the seller, under Cardmarket&apos;s terms.
      </p>

      <h2>Who can use it</h2>
      <p>
        Anyone can browse the site. To create an account you must be at least 13 years old. If you are under
        the age of majority where you live, ask a parent or guardian before signing up.
      </p>

      <h2>Not affiliated</h2>
      <p>
        Pokémon and all related names, card images and artwork are trademarks and © of Nintendo, Creatures
        Inc., GAME FREAK inc. and The Pokémon Company. PokeBok is not affiliated with or endorsed by them.
        Card data and images come from the community project <a href="https://tcgdex.dev/">TCGdex</a>; they
        may contain errors or gaps. Rights holders who want content removed can contact us
        {email ? (
          <>
            {" "}
            at <a href={`mailto:${email}`}>{email}</a>
          </>
        ) : null}
        .
      </p>
      <p>
        Estimated card values come from Cardmarket&apos;s price trends (via TCGdex), converted with the
        European Central Bank&apos;s exchange rates. They reflect recent sales, mostly of Near Mint cards, and
        are a rough guide only, not an offer, appraisal or advice. What a card actually sells for depends on
        its condition and the market. PokeBok is not affiliated with or endorsed by Cardmarket.
      </p>

      <h2>Your account</h2>
      <p>
        Keep your password private; you are responsible for activity on your account. We recommend turning on
        two-step verification on your account page. Changing your email or password, or deleting your account,
        asks for your current password, or a code from your authenticator app if two-step verification is on.
        Your display name must not impersonate others or contain offensive or unlawful content.
      </p>
      <p>
        You can export your data at any time from your account page. You can also delete your account there:
        deletion is immediate and permanent, removes your account, email address, profile, collection and
        wishlist, and cannot be undone. Encrypted backups that still hold the data expire within 30 days, as
        described in the <Link href="/legal/privacy">Privacy Policy</Link>.
      </p>

      <h2>Acceptable use</h2>
      <ul>
        <li>
          Do not try to access other people&apos;s accounts or data, or to get around security measures.
        </li>
        <li>
          Do not overload the site, for example with automated bulk downloading. Use TCGdex directly if you
          need the card data.
        </li>
        <li>Do not use the site for anything unlawful.</li>
      </ul>
      <p>
        We may suspend or delete accounts that break these rules. Where possible we will tell you why
        beforehand.
      </p>

      <h2>No warranty</h2>
      <p>
        The service is provided free of charge and as is, without guarantees of availability or accuracy. We
        may change or discontinue features, and will try to give notice before removing the ability to export
        your data. To the extent the law allows, we are not liable for indirect losses arising from use of the
        site. Nothing in these terms limits rights you have under mandatory consumer law.
      </p>

      <h2>Changes</h2>
      <p>We may update these terms. The date above shows the latest version.</p>

      <h2>Law and contact</h2>
      <p>
        These terms are governed by Swedish law, without affecting mandatory protections of the country you
        live in. How we handle personal data is described in the{" "}
        <Link href="/legal/privacy">Privacy Policy</Link>.
        {email && (
          <>
            {" "}
            Questions: <a href={`mailto:${email}`}>{email}</a>.
          </>
        )}
      </p>
    </LegalPage>
  );
}
