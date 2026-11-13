import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION } from "@/lib/seo";

/** The dark theme's page colour (globals.css --bg, layout.tsx themeColor). */
const DARK = "#121116";

/**
 * The web app manifest: what a phone shows when PokeBok is added to its home screen. The
 * splash screen takes background_color, which without a manifest was white. It is always the
 * dark page colour (the owner's choice): the splash shows before the page loads, so neither the
 * site's theme switch nor, in most browsers, the phone's dark mode can reach it. In light mode
 * the page's own theme colour takes over the status bar once it loads.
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
    background_color: DARK,
    theme_color: DARK,
    icons: [
      { src: "/brand/app-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/app-icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/brand/app-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
