"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { login, loginWithPasscode, type LoginState } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const [withPasscode, setWithPasscode] = useState(false);
  return withPasscode ? (
    <PasscodeForm next={next} onBack={() => setWithPasscode(false)} />
  ) : (
    <PasswordForm next={next} onPasscode={() => setWithPasscode(true)} />
  );
}

function PasswordForm({ next, onPasscode }: { next: string; onPasscode: () => void }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="flex flex-col gap-3">
        <input type="hidden" name="next" value={next} />
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Username</span>
          <input
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            defaultValue={state.username}
            aria-invalid={!!state.error}
            aria-describedby={state.error ? "login-error" : undefined}
            className="field"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Password</span>
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            aria-invalid={!!state.error}
            aria-describedby={state.error ? "login-error" : undefined}
            className="field"
          />
        </label>
        {state.error && (
          <p id="login-error" role="alert" className="text-alarm">
            ⚠ {state.error}
          </p>
        )}
        <button type="submit" disabled={pending} className="btn btn-primary w-full">
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="text-sm">
        New here?{" "}
        <Link href={next === "/" ? "/signup" : `/signup?next=${encodeURIComponent(next)}`} className="font-semibold">
          Create an account
        </Link>
      </p>
      <button type="button" onClick={onPasscode} className="self-start text-sm text-ink-soft underline underline-offset-2">
        Have a passcode instead?
      </button>
    </div>
  );
}

function PasscodeForm({ next, onBack }: { next: string; onBack: () => void }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginWithPasscode, {});
  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="flex flex-col gap-3">
        <input type="hidden" name="next" value={next} />
        <label htmlFor="passcode" className="font-semibold">
          Workspace passcode
        </label>
        <input
          id="passcode"
          name="passcode"
          type="password"
          autoComplete="current-password"
          required
          autoFocus
          aria-invalid={!!state.error}
          aria-describedby={state.error ? "passcode-error" : "passcode-help"}
          className="field"
        />
        <p id="passcode-help" className="text-sm text-ink-soft">
          For workspaces shared before accounts existed.
        </p>
        {state.error && (
          <p id="passcode-error" role="alert" className="text-alarm">
            ⚠ {state.error}
          </p>
        )}
        <button type="submit" disabled={pending} className="btn btn-primary w-full">
          {pending ? "Signing in…" : "Sign in with passcode"}
        </button>
      </form>
      <button type="button" onClick={onBack} className="self-start text-sm text-ink-soft underline underline-offset-2">
        Use a username and password
      </button>
    </div>
  );
}
