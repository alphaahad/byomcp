"use server";

import { cookies } from "next/headers";
import { requireSession } from "@/server/auth/guard";
import { SESSION_COOKIE, SESSION_TTL_MS, createSessionValue } from "@/server/auth/session";
import { env } from "@/server/env";
import { changePassword } from "@/server/workspaces/accounts";

export type ChangePasswordState = { ok?: boolean; error?: string; field?: "username" | "password" | "confirm" };

/** Change your own password. Every other session is signed out; this browser stays signed in. */
export async function changePasswordAction(_prev: ChangePasswordState, formData: FormData): Promise<ChangePasswordState> {
  const ws = await requireSession();
  const r = await changePassword(
    ws.id,
    String(formData.get("current") ?? "").slice(0, 1024),
    String(formData.get("password") ?? "").slice(0, 1024),
    String(formData.get("confirm") ?? "").slice(0, 1024),
  );
  if (!r.ok) return { error: r.error, field: r.field };
  // The change invalidated sessions issued before now, including this one: issue a fresh one.
  const { CREDENTIALS_ENCRYPTION_KEY, APP_PASSCODE } = env();
  (await cookies()).set(SESSION_COOKIE, createSessionValue({ encryptionKey: CREDENTIALS_ENCRYPTION_KEY, passcode: APP_PASSCODE }, ws.id), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
  return { ok: true };
}
