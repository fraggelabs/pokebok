"use client";

import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";
import {
  applyTheme,
  readThemeCookie,
  resolveTheme,
  serializeThemeCookie,
  type ResolvedTheme,
} from "@/lib/theme";
import { MoonIcon, SunIcon } from "@/components/ui/icons";

const DARK_QUERY = "(prefers-color-scheme: dark)";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function getTheme(): ResolvedTheme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function syncFromCookie() {
  const preference = readThemeCookie(document.cookie);
  const theme = resolveTheme(preference, window.matchMedia(DARK_QUERY).matches);
  applyTheme(document.documentElement, preference, theme);
}

export function ThemeToggle() {
  // null on the server; the icons are switched by CSS so nothing flashes.
  const theme = useSyncExternalStore(subscribe, getTheme, () => null);

  // React's dev-mode remount strips attributes the inline script set; restore them.
  useLayoutEffect(syncFromCookie, []);

  // Follow OS changes while the user has not made an explicit choice.
  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);
    const onChange = () => {
      if (readThemeCookie(document.cookie) === "system") syncFromCookie();
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  function toggle() {
    const next: ResolvedTheme = getTheme() === "dark" ? "light" : "dark";
    document.cookie = serializeThemeCookie(next);
    applyTheme(document.documentElement, next, next);
  }

  const label =
    theme === null ? "Toggle color theme" : `Switch to ${theme === "dark" ? "light" : "dark"} theme`;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      data-testid="theme-toggle"
      className="group relative grid size-10 place-items-center rounded-full text-text-muted transition-colors hover:bg-surface-sunken hover:text-text"
    >
      <SunIcon className="size-5 dark:hidden" />
      <MoonIcon className="hidden size-5 dark:block" />
    </button>
  );
}
