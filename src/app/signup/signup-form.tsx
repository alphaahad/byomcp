"use client";

import Link from "next/link";
import { useActionState, useState, type ReactNode } from "react";
import { PASSWORD_MIN, passwordProblem, usernameProblem } from "@/lib/accounts";
import { signup, type SignupState } from "@/app/login/actions";

export function SignupForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<SignupState, FormData>(signup, {});
  const [username, setUsername] = useState(state.username ?? "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [touched, setTouched] = useState({ username: false, password: false, confirm: false });

  // Instant hints once a field has been left; the server checks again on submit.
  const hint = {
    username: touched.username && username ? usernameProblem(username) : null,
    password: touched.password && password ? passwordProblem(password, username) : null,
    confirm: touched.confirm && confirm && confirm !== password ? "The two passwords don't match." : null,
  };
  const serverError = (f: "username" | "password" | "confirm") => (state.field === f ? state.error : null);
  const fieldError = (f: "username" | "password" | "confirm") => hint[f] ?? serverError(f);

  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="flex flex-col gap-3" noValidate>
        <input type="hidden" name="next" value={next} />
        <Field
          id="username"
          label="Username"
          help="3–30 characters: letters, numbers, - and _."
          error={fieldError("username")}
          input={
            <input
              id="username"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              maxLength={30}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, username: true }))}
              aria-invalid={!!fieldError("username")}
              aria-describedby="username-help username-error"
              className="field"
            />
          }
        />
        <Field
          id="password"
          label="Password"
          help={`At least ${PASSWORD_MIN} characters. A short phrase is easiest to remember.`}
          error={fieldError("password")}
          input={
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, password: true }))}
              aria-invalid={!!fieldError("password")}
              aria-describedby="password-help password-error"
              className="field"
            />
          }
        />
        <Field
          id="confirm"
          label="Password again"
          error={fieldError("confirm")}
          input={
            <input
              id="confirm"
              name="confirm"
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, confirm: true }))}
              aria-invalid={!!fieldError("confirm")}
              aria-describedby="confirm-error"
              className="field"
            />
          }
        />
        {state.error && !state.field && (
          <p role="alert" className="text-alarm">
            ⚠ {state.error}
          </p>
        )}
        <button type="submit" disabled={pending} className="btn btn-primary w-full">
          {pending ? "Creating your account…" : "Create account"}
        </button>
        <p className="text-xs text-ink-soft">
          There&apos;s no email or password reset, so keep your password somewhere safe. Use test data only: this is a demo.
        </p>
      </form>
      <p className="text-sm">
        Already have an account?{" "}
        <Link href={next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`} className="font-semibold">
          Sign in
        </Link>
      </p>
    </div>
  );
}

function Field({ id, label, help, error, input }: { id: string; label: string; help?: string; error: string | null | undefined; input: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {input}
      {help && (
        <p id={`${id}-help`} className="text-xs text-ink-soft">
          {help}
        </p>
      )}
      <p id={`${id}-error`} role={error ? "alert" : undefined} className="text-sm text-alarm empty:hidden">
        {error ? `⚠ ${error}` : ""}
      </p>
    </div>
  );
}
