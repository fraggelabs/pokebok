import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION } from "@/lib/seo";

/** The page colours of the light and dark themes (globals.css --bg, layout.tsx themeColor). */
const LIGHT = "#f7f5f2";
const DARK = "#121116";

/**
 * The web app manifest: what a phone shows when PokeBok is added to its home screen. The
 * splash screen takes background_color, which without a manifest was white. Browsers that
 * know color_scheme_dark (Web App Manifest, w3c/manifest#975) use the dark colours when the
 * phone is in dark mode; the others keep the light ones. The site's own theme switch can't
 * reach the splash, which shows before the page loads.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PokeBok",
    short_name: "PokeBok",
    description: SITE_DESCRIPTION,
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: LIGHT,
    theme_color: LIGHT,
    color_scheme_dark: { background_color: DARK, theme_color: DARK },
    icons: [
      { src: "/brand/app-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/app-icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/brand/app-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  } as MetadataRoute.Manifest;
}
