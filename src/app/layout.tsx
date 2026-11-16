import type { Metadata, Viewport } from "next";
import { Baloo_2, Geist, Geist_Mono, Nunito } from "next/font/google";
import { WishlistProvider } from "@/components/collection/wishlist-heart";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { MobileNavBar } from "@/components/layout/nav-links";
import { SiteAnalytics } from "@/components/analytics";
import { InlineScript } from "@/components/theme/inline-script";
import { SITE_DESCRIPTION, SITE_TITLE } from "@/lib/seo";
import { siteUrl } from "@/lib/supabase/env";
import { referrerOriginScript } from "@/lib/analytics";
import { imageRetryScript } from "@/lib/catalog/image-retry";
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

// The logo and headings (font-logo, font-display).
const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
});

// Buttons (font-control): thick and round, so the roundness shows even at small sizes.
const baloo = Baloo_2({
  variable: "--font-baloo",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: SITE_TITLE,
    template: "%s · PokeBok",
  },
  description: SITE_DESCRIPTION,
  openGraph: { siteName: "PokeBok", type: "website" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f5f2" },
    { media: "(prefers-color-scheme: dark)", color: "#121116" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${nunito.variable} ${baloo.variable} h-full antialiased`}
    >
      <head>
        <InlineScript html={themeInitScript} />
        <InlineScript html={imageRetryScript} />
        <InlineScript html={referrerOriginScript} />
      </head>
      <body className="flex min-h-full flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        <a
          href="#main"
          className="sr-only z-50 rounded-corner bg-accent px-4 py-2 text-sm font-medium text-accent-contrast focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" tabIndex={-1} className="flex-1 outline-none">
          <WishlistProvider>{children}</WishlistProvider>
        </main>
        <SiteFooter />
        <MobileNavBar />
        {/* Only on Vercel, which serves the script; a local or CI build has none to load. */}
        {process.env.VERCEL && <SiteAnalytics />}
      </body>
    </html>
  );
}
