import { connection } from "next/server";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { PageHeader, Window } from "@/components/ui";
import { requireWorkspace } from "@/server/auth/guard";
import { accountInfo } from "@/server/workspaces/accounts";
import { ChangePasswordForm } from "./change-password-form";

export const metadata = { title: "Account · BYOMCP" };

export default function AccountPage() {
  return (
    <AppShell crumbs={[{ label: "Account" }]}>
      <PageHeader title="Account" lead="How you sign in to this workspace." />
      <Suspense fallback={<p className="text-ink-soft">Loading…</p>}>
        <Account />
      </Suspense>
    </AppShell>
  );
}

async function Account() {
  await connection();
  const ws = await requireWorkspace();
  const info = await accountInfo(ws.id);
  const created = info?.createdAt.toLocaleDateString("en-GB", { dateStyle: "medium" });

  if (!info?.username) {
    return (
      <Window title="Signed in with a passcode">
        <p className="text-sm">
          This workspace ({ws.label}) opens with a passcode someone shared with you, so there&apos;s no username or password to change. To have
          your own login, sign out and create an account.
        </p>
      </Window>
    );
  }

  return (
    <div className="flex max-w-xl flex-col gap-5">
      <Window title="Your login">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-ink-soft">Username</dt>
          <dd className="font-medium">@{info.username}</dd>
          <dt className="text-ink-soft">Workspace</dt>
          <dd>{ws.label}</dd>
          <dt className="text-ink-soft">Created</dt>
          <dd>{created}</dd>
        </dl>
      </Window>
      <Window title="Change your password" status={["Changing it signs you out on every other device"]}>
        <ChangePasswordForm username={info.username} />
      </Window>
    </div>
  );
}
