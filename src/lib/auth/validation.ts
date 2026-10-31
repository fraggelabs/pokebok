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

export function validatePassword(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH)
    return `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`;
  if (password.length > MAX_PASSWORD_LENGTH)
    return `Use at most ${MAX_PASSWORD_LENGTH} characters for your password.`;
  return null;
}

export function validateDisplayName(name: string): string | null {
  if (name.trim().length > MAX_DISPLAY_NAME_LENGTH)
    return `Use at most ${MAX_DISPLAY_NAME_LENGTH} characters.`;
  return null;
}

/**
 * Only allows redirects to paths on this site ("/collection"), never to other origins
 * ("//evil.com", "https://…"), so auth links cannot be abused as open redirects.
 */
export function safeNextPath(next: string | null | undefined, fallback = "/collection"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
