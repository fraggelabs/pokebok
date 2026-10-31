export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_COOKIE = "theme";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function parseThemePreference(value: string | null | undefined): ThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): ResolvedTheme {
  if (preference === "system") return systemPrefersDark ? "dark" : "light";
  return preference;
}

export function serializeThemeCookie(preference: ThemePreference): string {
  // "system" clears the cookie so the OS setting applies again.
  if (preference === "system") return `${THEME_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
  return `${THEME_COOKIE}=${preference}; path=/; max-age=${ONE_YEAR_SECONDS}; SameSite=Lax`;
}

export function readThemeCookie(cookieString: string): ThemePreference {
  const match = cookieString.match(new RegExp(`(?:^|; )${THEME_COOKIE}=([^;]*)`));
  return parseThemePreference(match ? decodeURIComponent(match[1]) : null);
}

export function applyTheme(root: HTMLElement, preference: ThemePreference, theme: ResolvedTheme) {
  root.dataset.theme = theme;
  root.dataset.themePreference = preference;
  root.style.colorScheme = theme;
}

/**
 * Runs synchronously in <head> before first paint so the page never flashes
 * the wrong theme. Must stay self-contained ES5: it cannot import anything.
 */
export const themeInitScript = `(function(){try{var d=document.documentElement;var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=([^;]*)/);var p=m?decodeURIComponent(m[1]):"system";if(p!=="light"&&p!=="dark")p="system";var t=p==="system"?(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):p;d.setAttribute("data-theme",t);d.setAttribute("data-theme-preference",p);d.style.colorScheme=t}catch(e){}})()`;
