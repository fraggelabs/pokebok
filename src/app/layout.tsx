import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import { QuickCollectProvider } from "@/components/collection/quick-collect";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { MobileNavBar } from "@/components/layout/nav-links";
import { InlineScript } from "@/components/theme/inline-script";
import { siteUrl } from "@/lib/supabase/env";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Headings (font-display): a chunky, slightly condensed grotesque with some play in it.
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "PokeBok — The art of collecting",
    template: "%s · PokeBok",
  },
  description: "Explore every Pokémon card set, discover illustrators and track your collection.",
  openGraph: { siteName: "PokeBok", type: "website" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f1fa" },
    { media: "(prefers-color-scheme: dark)", color: "#131226" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${bricolage.variable} h-full antialiased`}
    >
      <head>
        <InlineScript html={themeInitScript} />
        {/* Card images come straight from TCGdex: open the connection before the first one is needed. */}
        <link rel="preconnect" href="https://assets.tcgdex.net" />
      </head>
      <body className="flex min-h-full flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-contrast focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" tabIndex={-1} className="flex-1 outline-none">
          <QuickCollectProvider>{children}</QuickCollectProvider>
        </main>
        <SiteFooter />
        <MobileNavBar />
      </body>
    </html>
  );
}
