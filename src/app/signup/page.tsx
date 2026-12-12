import { Suspense } from "react";
import { AuthShell } from "@/app/login/auth-shell";
import { safeNextPath } from "@/server/auth/session";
import { SignupForm } from "./signup-form";

export const metadata = { title: "Create an account · BYOMCP" };

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return (
    <AuthShell title="Create an account" lead="Pick a username and a password. You'll get your own workspace straight away.">
      <Suspense fallback={<SignupForm next="/" />}>
        <SignupWithNext searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function SignupWithNext({ searchParams }: Pick<PageProps<"/signup">, "searchParams">) {
  const { next } = await searchParams;
  return <SignupForm next={safeNextPath(Array.isArray(next) ? next[0] : next)} />;
}
