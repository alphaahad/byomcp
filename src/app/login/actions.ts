"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "@/server/env";
import { clientIp, loginBlocked, recordFailedLogin } from "@/server/auth/login-limit";
import { SESSION_COOKIE, SESSION_TTL_MS, createSessionValue, safeNextPath } from "@/server/auth/session";
import { createAccount, ownerHasLogin, signInWithPassword } from "@/server/workspaces/accounts";
import { recordSignIn, workspaceForPasscode, type Workspace } from "@/server/workspaces/workspaces";

export type LoginState = { error?: string; username?: string };
export type SignupState = { error?: string; field?: "username" | "password" | "confirm"; username?: string };

const BLOCKED = "Too many wrong tries from this network. Wait 15 minutes, then try again.";

/** Sign this browser in to a workspace, then go where the person was heading. */
async function startSession(workspace: Workspace, next: unknown): Promise<never> {
  const { CREDENTIALS_ENCRYPTION_KEY, APP_PASSCODE } = env();
  (await cookies()).set(SESSION_COOKIE, createSessionValue({ encryptionKey: CREDENTIALS_ENCRYPTION_KEY, passcode: APP_PASSCODE }, workspace.id), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
  await recordSignIn(workspace.id);
  redirect(safeNextPath(next));
}

async function failed(ip: string) {
  const wait = await recordFailedLogin(ip);
  await new Promise((r) => setTimeout(r, wait));
}

/** Username and password. */
export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").slice(0, 100);
  const password = String(formData.get("password") ?? "").slice(0, 1024);
  const ip = clientIp(await headers());
  if (await loginBlocked(ip)) return { error: BLOCKED, username };

  const workspace = await signInWithPassword(username, password);
  if (!workspace) {
    await failed(ip);
    return { error: "That username and password don't match. Check both and try again.", username };
  }
  return startSession(workspace, formData.get("next"));
}

/** The fallback: a passcode you were given before accounts existed. */
export async function loginWithPasscode(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const { APP_PASSCODE } = env();
  const attempt = String(formData.get("passcode") ?? "").slice(0, 200);
  const ip = clientIp(await headers());
  if (await loginBlocked(ip)) return { error: BLOCKED };

  const workspace = await workspaceForPasscode(attempt, APP_PASSCODE, await ownerHasLogin());
  if (!workspace) {
    await failed(ip);
    return { error: "That passcode didn't work. Check it with whoever shared it, or create an account instead." };
  }
  return startSession(workspace, formData.get("next"));
}

/** Create an account and sign straight in. */
export async function signup(_prev: SignupState, formData: FormData): Promise<SignupState> {
  const username = String(formData.get("username") ?? "").slice(0, 100);
  const result = await createAccount({
    username,
    password: String(formData.get("password") ?? "").slice(0, 1024),
    confirm: String(formData.get("confirm") ?? "").slice(0, 1024),
    ip: clientIp(await headers()),
  });
  if (!result.ok) return { error: result.error, field: result.field, username };
  return startSession(result.workspace, formData.get("next"));
}

export async function logout(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
