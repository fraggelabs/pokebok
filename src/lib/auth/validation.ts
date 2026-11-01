/** Input validation for auth and account forms (runs on the server; never trust the browser). */

export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 72; // bcrypt limit used by Supabase Auth
export const MAX_DISPLAY_NAME_LENGTH = 50;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function readString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return "Enter your email address.";
  if (trimmed.length > 254 || !EMAIL.test(trimmed)) return "Enter a valid email address.";
  return null;
}

/** The symbols Supabase Auth counts for its "symbols" password requirement. */
const SYMBOLS = /[!@#$%^&*()_+\-=[\]{};':"|<>?,./`~]/;

/** What a password must contain; mirrors the Supabase Auth settings (Authentication → Email). */
export const PASSWORD_RULES = `At least ${MIN_PASSWORD_LENGTH} characters, with a lowercase and an uppercase letter, a digit and a symbol.`;

export function validatePassword(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH)
    return `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`;
  if (password.length > MAX_PASSWORD_LENGTH)
    return `Use at most ${MAX_PASSWORD_LENGTH} characters for your password.`;
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password) || !SYMBOLS.test(password))
    return "Use a lowercase and an uppercase letter, a digit and a symbol (such as ! or ?) in your password.";
  return null;
}

export function validateDisplayName(name: string): string | null {
  if (name.trim().length > MAX_DISPLAY_NAME_LENGTH)
    return `Use at most ${MAX_DISPLAY_NAME_LENGTH} characters.`;
  return null;
}

const LOCAL = "https://local.invalid";

/**
 * Only allows redirects to paths on this site ("/collection"), never to other origins
 * ("//evil.com", "https://…"), so auth links cannot be abused as open redirects. The path is
 * resolved the way a browser would (which drops tabs and newlines, so "/\t/evil.com" means
 * "//evil.com") and must stay on our origin; the normalized path is returned.
 */
export function safeNextPath(next: string | null | undefined, fallback = "/collection"): string {
  if (!next || !next.startsWith("/")) return fallback;
  try {
    const url = new URL(next, LOCAL);
    if (url.origin !== LOCAL || !url.pathname.startsWith("/") || url.pathname.startsWith("//"))
      return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
