/**
 * Self-serve accounts: the username and password rules, shared by the sign-up
 * form (instant feedback) and the server (the real check). Pure, no I/O.
 */

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 30;
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

/** Lowercase letters and numbers, plus - and _ after the first character. Same rule as the database check. */
export const USERNAME_RE = /^[a-z0-9][a-z0-9_-]{2,29}$/;

/** Names that could be mistaken for the site or its staff. */
const RESERVED = new Set([
  "admin", "administrator", "root", "owner", "system", "support", "help", "security", "staff", "team",
  "byomcp", "unleashx", "api", "mcp", "login", "signup", "account", "settings", "null", "undefined",
]);

/** How a username is stored and compared: trimmed and lowercase. */
export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

/** A plain-language problem with this username, or null if it's fine. */
export function usernameProblem(raw: string): string | null {
  const u = normalizeUsername(raw);
  if (u.length < USERNAME_MIN) return `Use at least ${USERNAME_MIN} characters for your username.`;
  if (u.length > USERNAME_MAX) return `Use at most ${USERNAME_MAX} characters for your username.`;
  if (!USERNAME_RE.test(u)) return "Use only letters, numbers, - and _ in your username, starting with a letter or number.";
  if (RESERVED.has(u)) return "That username is reserved. Try another.";
  return null;
}

/** A plain-language problem with this password, or null if it's fine. */
export function passwordProblem(password: string, username = ""): string | null {
  if (password.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters for your password.`;
  if (password.length > PASSWORD_MAX) return `Use at most ${PASSWORD_MAX} characters for your password.`;
  if (!password.trim()) return "Your password can't be only spaces.";
  const u = normalizeUsername(username);
  if (u && password.toLowerCase().includes(u)) return "Your password can't contain your username.";
  if (/^(.)\1+$/.test(password)) return "Your password can't be one character repeated.";
  return null;
}
