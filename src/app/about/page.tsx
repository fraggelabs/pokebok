import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer, PageIntro } from "@/components/layout/page-intro";
import { contactEmail } from "@/lib/legal";

export const metadata: Metadata = {
  title: "About",
  description:
    "What PokeBok is, who makes it, and answers to common questions about card data, prices, finishes and accounts.",
};

const body =
  "space-y-4 leading-relaxed text-text-muted [&_a]:link [&_h2]:mt-12 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-text [&_h3]:mt-8 [&_h3]:font-semibold [&_h3]:text-text [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-text [&_ul]:space-y-2";

export default function AboutPage() {
  // The mistakes question only shows when there is an address to write to.
  const email = contactEmail();

  return (
    <PageContainer>
      <article className="max-w-2xl">
        <PageIntro title="About PokeBok">
          <p>A free place to look up English Pokémon cards and keep track of your own.</p>
        </PageIntro>

        <div className={`mt-10 ${body}`}>
          <p>
            PokeBok is my passion project. I&apos;m Andreas Johansson, and I made it first of all for myself:
            a place to look up cards, see what they look like and keep track of my own collection. Since I
            built it anyway, I might as well share it with anyone who enjoys Pokémon cards as much as I do.
          </p>
          <p>
            PokeBok covers the English Pokémon card catalog. It will always be free. There are no ads, no paid
            extras and no tracking cookies. I only count visits anonymously, to see which pages people use,
            and I can&apos;t see who you are or what you do. If you create an account, it holds only what your
            collection and wishlist need, as the <Link href="/legal/privacy">Privacy Policy</Link> explains.
          </p>
          <p>
            The site is always being worked on, and I&apos;ll keep improving it. PokeBok is an unofficial fan
            site and isn&apos;t affiliated with Nintendo, Creatures, GAME FREAK or The Pokémon Company.
          </p>

          <h2>What you can do here</h2>
          <ul>
            <li>
              Search every English card, browse them <Link href="/sets">set by set</Link>, or see the{" "}
              <Link href="/new">newest cards</Link> first.
            </li>
            <li>
              Explore <Link href="/themes">themes</Link> and artwork tags, such as cards set under the stars
              or in autumn.
            </li>
            <li>
              Look up <Link href="/illustrators">illustrators</Link>, with a short biography and every card
              they drew.
            </li>
            <li>
              Open a Pokémon&apos;s page for facts about it and all its cards. Card pages also show what it
              evolves from and into.
            </li>
            <li>See each card&apos;s finish come alive with a holographic effect on screen.</li>
            <li>Check a card&apos;s estimated value, with a link to offers on Cardmarket.</li>
            <li>
              With a free account: keep your <Link href="/collection">collection</Link> and see its estimated
              value, keep a wishlist, and get suggestions for cards you might like.
            </li>
          </ul>

          <h2>Questions and answers</h2>

          <h3>Where does the card data come from?</h3>
          <p>
            Cards, images and prices come from <a href="https://tcgdex.dev/">TCGdex</a>, and PokeBok checks it
            for new and changed sets every night. Pokémon names and facts come from{" "}
            <a href="https://pokeapi.co/">PokéAPI</a>, and illustrator biographies from{" "}
            <a href="https://bulbapedia.bulbagarden.net/">Bulbapedia</a>.
          </p>

          <h3>What are the prices?</h3>
          <p>
            They are estimated values based on Cardmarket&apos;s price trends, which TCGdex publishes. They
            are updated every day. Prices are in euro, and with an account you can choose another currency,
            such as US dollars, pounds or Swedish kronor. When Cardmarket&apos;s trend and its 30-day average
            are far apart, the card shows a range instead of one figure. A value is a guide, not an offer:
            what a card sells for depends on its condition and the seller.
          </p>

          <h3>Why does a card have no price or picture?</h3>
          <p>
            Some cards have no price data on Cardmarket. Others share one Cardmarket product with a different
            card, so the price can&apos;t be told apart. Rather than show a price that may belong to another
            card, PokeBok shows none. A picture is missing when TCGdex doesn&apos;t have one yet.
          </p>

          <h3>What do the finish names mean?</h3>
          <ul>
            <li>
              <strong>No foil:</strong> a plain card without shine.
            </li>
            <li>
              <strong>Holo (artwork):</strong> the artwork window shines, the rest of the card doesn&apos;t.
            </li>
            <li>
              <strong>Reverse holo:</strong> the card shines everywhere except the artwork.
            </li>
            <li>
              <strong>Full-card holo:</strong> the whole card shines.
            </li>
            <li>
              <strong>Textured full art:</strong> the artwork fills the card, with fine etched lines in the
              foil.
            </li>
            <li>
              <strong>Illustration foil:</strong> a full-card illustration with a gentle foil and glitter.
            </li>
            <li>
              <strong>Rainbow</strong> and <strong>Gold:</strong> secret rares in rainbow or gold foil.
            </li>
            <li>
              <strong>Shiny glitter:</strong> the glittering foil of shiny rare cards.
            </li>
            <li>
              <strong>Cosmos:</strong> the foil of Radiant Pokémon cards.
            </li>
            <li>
              <strong>ACE SPEC:</strong> the special foil of ACE SPEC cards.
            </li>
          </ul>
          <p>The shine on screen is an imitation and can look different from the real card.</p>

          <h3>Do I need an account?</h3>
          <p>
            No, you can browse everything without one. An account, made with an email address and a password,
            is only needed to keep a collection, a wishlist and suggestions. It&apos;s free.
          </p>

          <h3>What happens to my data?</h3>
          <p>
            Your account holds your email address, your collection and wishlist, and a few settings such as
            your currency. It is never sold or shared for advertising. You can download it or delete your
            account at any time from the Account page. The <Link href="/legal/privacy">Privacy Policy</Link>{" "}
            has the details.
          </p>

          <h3>Does PokeBok earn money from the Cardmarket links?</h3>
          <p>No. The links carry no commission, and PokeBok sells nothing.</p>

          {email && (
            <>
              <h3>I found a mistake. How do I report it?</h3>
              <p>
                Please email me at <a href={`mailto:${email}`}>{email}</a> and tell me which card or page it
                is about. Thank you for helping.
              </p>
            </>
          )}
        </div>
      </article>
    </PageContainer>
  );
}
