import "server-only";
/**
 * Self-serve accounts: anyone can create one (a username and a password) and is
 * signed straight in to their own new workspace. Passcode workspaces still work
 * as a fallback; the owner signs in with a username once one is set
 * (scripts/set-owner-login.mts).
 */
import { and, eq, isNull, sql } from "drizzle-orm";
import { normalizeUsername, passwordProblem, usernameProblem } from "@/lib/accounts";
import { keyedIpHash } from "@/server/auth/login-limit";
import { burnPasswordCheck, hashPassword, temporaryPassword, verifyPassword } from "@/server/auth/password";
import { db } from "@/server/db";
import { workspaces } from "@/server/db/schema";
import type { Workspace } from "./workspaces";

/** New accounts per network per hour, and for everyone per day: keeps sign-up from being scripted. */
export const SIGNUPS_PER_IP_PER_HOUR = 5;
export const SIGNUPS_PER_DAY = 300;

type Fail = { ok: false; error: string; field?: "username" | "password" | "confirm" };

const isUniqueViolation = (err: unknown) => {
  const e = err as { code?: string; cause?: { code?: string }; message?: string };
  return e?.code === "23505" || e?.cause?.code === "23505" || /workspaces_username_unique/.test(String(e?.message ?? ""));
};

export async function createAccount(input: { username: string; password: string; confirm: string; ip: string }): Promise<{ ok: true; workspace: Workspace } | Fail> {
  const usernameError = usernameProblem(input.username);
  if (usernameError) return { ok: false, error: usernameError, field: "username" };
  const username = normalizeUsername(input.username);
  const passwordError = passwordProblem(input.password, username);
  if (passwordError) return { ok: false, error: passwordError, field: "password" };
  if (input.password !== input.confirm) return { ok: false, error: "The two passwords don't match.", field: "confirm" };

  const d = db();
  const ipHash = keyedIpHash("signup", input.ip);
  const [{ fromIp, today }] = await d
    .select({
      fromIp: sql<number>`count(*) filter (where ${workspaces.signupIpHash} = ${ipHash} and ${workspaces.createdAt} > now() - interval '1 hour')::int`,
      today: sql<number>`count(*) filter (where ${workspaces.signupIpHash} is not null and ${workspaces.createdAt} > now() - interval '1 day')::int`,
    })
    .from(workspaces);
  if (fromIp >= SIGNUPS_PER_IP_PER_HOUR) return { ok: false, error: "Too many new accounts from this network. Try again in an hour." };
  if (today >= SIGNUPS_PER_DAY) return { ok: false, error: "BYOMCP has had a lot of new accounts today. Try again tomorrow." };

  try {
    const [w] = await d
      .insert(workspaces)
      .values({ label: username, username, passwordHash: await hashPassword(input.password), signupIpHash: ipHash })
      .returning({ id: workspaces.id, label: workspaces.label, isOwner: workspaces.isOwner });
    return { ok: true, workspace: w };
  } catch (err) {
    if (isUniqueViolation(err)) return { ok: false, error: "That username is taken. Try another.", field: "username" };
    throw err;
  }
}

/** The workspace for this username and password, or null. Same answer and similar time whether the username exists or not. */
export async function signInWithPassword(rawUsername: string, password: string): Promise<Workspace | null> {
  const username = normalizeUsername(rawUsername);
  if (!username || !password || password.length > 1024) {
    await burnPasswordCheck(password.slice(0, 1024));
    return null;
  }
  const [w] = await db()
    .select({ id: workspaces.id, label: workspaces.label, isOwner: workspaces.isOwner, passwordHash: workspaces.passwordHash })
    .from(workspaces)
    .where(and(eq(workspaces.username, username), isNull(workspaces.revokedAt)))
    .limit(1);
  if (!w?.passwordHash) {
    await burnPasswordCheck(password);
    return null;
  }
  if (!(await verifyPassword(password, w.passwordHash))) return null;
  return { id: w.id, label: w.label, isOwner: w.isOwner };
}

/** Set a new password and sign out every existing session for this account. */
export async function setPassword(workspaceId: string, password: string): Promise<void> {
  await db()
    .update(workspaces)
    .set({ passwordHash: await hashPassword(password), sessionsValidAfter: new Date() })
    .where(eq(workspaces.id, workspaceId));
}

/** The signed-in person changes their own password (needs the current one). */
export async function changePassword(workspaceId: string, current: string, next: string, confirm: string): Promise<{ ok: true } | Fail> {
  const [w] = await db()
    .select({ username: workspaces.username, passwordHash: workspaces.passwordHash })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .limit(1);
  if (!w?.username || !w.passwordHash) return { ok: false, error: "This workspace signs in with a passcode, so it has no password to change." };
  if (!(await verifyPassword(current, w.passwordHash))) return { ok: false, error: "Your current password isn't right.", field: "password" };
  const problem = passwordProblem(next, w.username);
  if (problem) return { ok: false, error: problem, field: "password" };
  if (next !== confirm) return { ok: false, error: "The two new passwords don't match.", field: "confirm" };
  await setPassword(workspaceId, next);
  return { ok: true };
}

/** Owner only: give an account a one-time password (shown once) and sign it out everywhere. */
export async function resetPasswordByOwner(workspaceId: string): Promise<{ ok: true; username: string; password: string } | Fail> {
  const [w] = await db()
    .select({ username: workspaces.username, isOwner: workspaces.isOwner })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .limit(1);
  if (!w?.username) return { ok: false, error: "Only accounts with a username have a password to reset." };
  if (w.isOwner) return { ok: false, error: "Change your own password on the Account page." };
  const password = temporaryPassword();
  await setPassword(workspaceId, password);
  return { ok: true, username: w.username, password };
}

/** Whether the owner has set a username and password (after that, APP_PASSCODE stops opening the owner workspace). */
export async function ownerHasLogin(): Promise<boolean> {
  const [w] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(workspaces)
    .where(and(eq(workspaces.isOwner, true), sql`${workspaces.username} is not null`, sql`${workspaces.passwordHash} is not null`));
  return (w?.n ?? 0) > 0;
}

/** For the account page: who's signed in and how. */
export async function accountInfo(workspaceId: string): Promise<{ username: string | null; createdAt: Date } | null> {
  const [w] = await db()
    .select({ username: workspaces.username, createdAt: workspaces.createdAt })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .limit(1);
  return w ?? null;
}
