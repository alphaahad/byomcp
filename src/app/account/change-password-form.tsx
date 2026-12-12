"use client";

import { useActionState, useState } from "react";
import { PASSWORD_MIN, passwordProblem } from "@/lib/accounts";
import { changePasswordAction, type ChangePasswordState } from "./actions";

export function ChangePasswordForm({ username }: { username: string }) {
  const [state, action, pending] = useActionState<ChangePasswordState, FormData>(changePasswordAction, {});
  const [password, setPassword] = useState("");
  const hint = password ? passwordProblem(password, username) : null;

  return (
    <form action={action} className="flex flex-col gap-3 text-sm">
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Current password</span>
        <input name="current" type="password" autoComplete="current-password" required className="field" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">New password</span>
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={!!hint}
          aria-describedby="new-password-help"
          className="field"
        />
        <span id="new-password-help" className={hint ? "text-alarm" : "text-xs text-ink-soft"}>
          {hint ?? `At least ${PASSWORD_MIN} characters.`}
        </span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">New password again</span>
        <input name="confirm" type="password" autoComplete="new-password" required className="field" />
      </label>
      {state.error && (
        <p role="alert" className="text-alarm">
          ⚠ {state.error}
        </p>
      )}
      {state.ok && (
        <p role="status" className="text-ok">
          ✓ Password changed. You&apos;re still signed in here; other devices have been signed out.
        </p>
      )}
      <button type="submit" className="btn btn-primary self-start" disabled={pending}>
        {pending ? "Saving…" : "Change password"}
      </button>
    </form>
  );
}
