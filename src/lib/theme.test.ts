// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  parseThemePreference,
  readThemeCookie,
  resolveTheme,
  serializeThemeCookie,
  themeInitScript,
} from "./theme";

describe("theme preference", () => {
  it("accepts only light or dark, everything else means system", () => {
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference("dark")).toBe("dark");
    expect(parseThemePreference("purple")).toBe("system");
    expect(parseThemePreference(undefined)).toBe("system");
  });

  it("resolves system to the OS setting and keeps explicit choices", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("reads the theme cookie among other cookies", () => {
    expect(readThemeCookie("a=1; theme=dark; b=2")).toBe("dark");
    expect(readThemeCookie("mytheme=dark")).toBe("system");
    expect(readThemeCookie("")).toBe("system");
  });

  it("persists explicit choices for a year and clears the cookie for system", () => {
    expect(serializeThemeCookie("dark")).toContain("theme=dark");
    expect(serializeThemeCookie("dark")).toContain("max-age=31536000");
    expect(serializeThemeCookie("system")).toContain("max-age=0");
  });
});

describe("theme init script", () => {
  const root = document.documentElement;

  function runScript(osPrefersDark: boolean) {
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: osPrefersDark }));
    new Function(themeInitScript)();
  }

  afterEach(() => {
    document.cookie = "theme=; max-age=0";
    root.removeAttribute("data-theme");
    root.removeAttribute("data-theme-preference");
    vi.unstubAllGlobals();
  });

  it("follows the OS when no choice is saved", () => {
    runScript(true);
    expect(root.dataset.theme).toBe("dark");
    expect(root.dataset.themePreference).toBe("system");
  });

  it("applies the saved choice over the OS setting", () => {
    document.cookie = "theme=light";
    runScript(true);
    expect(root.dataset.theme).toBe("light");
    expect(root.style.colorScheme).toBe("light");
  });
});
