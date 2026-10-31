import type { Metadata } from "next";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="October 31, 2026">
      <h2>The service</h2>
      <p>
        Pokébok is a free, non-commercial fan site for browsing Japanese Pokémon cards and keeping a personal
        collection list. It is not a marketplace and has no connection to buying or selling cards.
      </p>

      <h2>Not affiliated</h2>
      <p>
        Pokémon and all related names, card images and artwork are trademarks and © of Nintendo, Creatures
        Inc., GAME FREAK inc. and The Pokémon Company. Pokébok is not affiliated with or endorsed by them.
        Card data comes from community sources and may contain errors.
      </p>

      <h2>Your account</h2>
      <p>
        Keep your password private. You are responsible for activity on your account. You can delete your
        account at any time. We may suspend accounts that abuse the service, for example by attempting to
        access other people&apos;s data or overload the site.
      </p>

      <h2>No warranty</h2>
      <p>
        The service is provided as is, without guarantees of availability or accuracy. We may change or
        discontinue features. We will try to give notice before removing the ability to export your data.
      </p>
    </LegalPage>
  );
}
