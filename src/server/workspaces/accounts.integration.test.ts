/**
 * Real database. Opt-in:  RUN_INTEGRATION=1 npx vitest run accounts.integration
 * Sign up, sign in, wrong password, taken username, password change and owner
 * reset (old sessions refused), and the per-network sign-up limit.
 * Every account it creates is deleted afterwards.
 */
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { like } from "drizzle-orm";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const enabled = process.env.RUN_INTEGRATION === "1";
if (enabled && !process.env.DATABASE_URL && existsSync(".env.local")) process.loadEnvFile(".env.local");

const tag = `it${randomBytes(3).toString("hex")}`; // unique per run, so parallel runs don't clash
const ip = `test-${tag}`;

describe.skipIf(!enabled)("self-serve accounts", () => {
  afterAll(async () => {
    const { db } = await import("@/server/db");
    const { workspaces } = await import("@/server/db/schema");
    await db().delete(workspaces).where(like(workspaces.username, `${tag}%`));
  });

  it("signs up, signs in, refuses wrong passwords and taken usernames", async () => {
    const a = await import("./accounts");
    const created = await a.createAccount({ username: `${tag}-Ana`, password: "a long test phrase", confirm: "a long test phrase", ip });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.workspace.label).toBe(`${tag}-ana`);
    expect(created.workspace.isOwner).toBe(false);

    expect((await a.signInWithPassword(`${tag}-ANA`, "a long test phrase"))?.id).toBe(created.workspace.id);
    expect(await a.signInWithPassword(`${tag}-ana`, "a long test phrasE")).toBeNull();
    expect(await a.signInWithPassword(`${tag}-nobody`, "a long test phrase")).toBeNull();

    const dupe = await a.createAccount({ username: `${tag}-ana`, password: "another long phrase", confirm: "another long phrase", ip: `${ip}-b` });
    expect(dupe).toMatchObject({ ok: false, field: "username" });
    const mismatch = await a.createAccount({ username: `${tag}-bo`, password: "a long test phrase", confirm: "different phrase!", ip: `${ip}-c` });
    expect(mismatch).toMatchObject({ ok: false, field: "confirm" });
  });

  it("changing or resetting a password signs out older sessions", async () => {
    const a = await import("./accounts");
    const ws = await import("./workspaces");
    const created = await a.createAccount({ username: `${tag}-cy`, password: "first long phrase", confirm: "first long phrase", ip: `${ip}-d` });
    if (!created.ok) throw new Error(created.error);
    const id = created.workspace.id;
    const before = Date.now() - 1000;

    expect(await a.changePassword(id, "wrong current one", "second long phrase", "second long phrase")).toMatchObject({ ok: false });
    expect(await a.changePassword(id, "first long phrase", "second long phrase", "second long phrase")).toEqual({ ok: true });
    const after = await ws.activeWorkspace(id);
    expect(after?.sessionsValidAfter && after.sessionsValidAfter.getTime()).toBeGreaterThan(before); // a session issued before now is refused
    expect(await a.signInWithPassword(`${tag}-cy`, "first long phrase")).toBeNull();
    expect((await a.signInWithPassword(`${tag}-cy`, "second long phrase"))?.id).toBe(id);

    const reset = await a.resetPasswordByOwner(id);
    if (!reset.ok) throw new Error(reset.error);
    expect(reset.password).toHaveLength(16);
    expect(await a.signInWithPassword(`${tag}-cy`, "second long phrase")).toBeNull();
    expect((await a.signInWithPassword(`${tag}-cy`, reset.password))?.id).toBe(id);
  });

  it("caps new accounts per network", async () => {
    const a = await import("./accounts");
    const capIp = `${ip}-cap`;
    const results = [];
    for (let i = 0; i < a.SIGNUPS_PER_IP_PER_HOUR + 1; i++) {
      results.push(await a.createAccount({ username: `${tag}-n${i}`, password: "a long test phrase", confirm: "a long test phrase", ip: capIp }));
    }
    expect(results.slice(0, a.SIGNUPS_PER_IP_PER_HOUR).every((r) => r.ok)).toBe(true);
    expect(results[a.SIGNUPS_PER_IP_PER_HOUR]).toMatchObject({ ok: false });
    expect((results[a.SIGNUPS_PER_IP_PER_HOUR] as { error: string }).error).toMatch(/Too many new accounts/);
  });

  it("a revoked account can't sign in", async () => {
    const a = await import("./accounts");
    const ws = await import("./workspaces");
    const created = await a.createAccount({ username: `${tag}-dee`, password: "a long test phrase", confirm: "a long test phrase", ip: `${ip}-e` });
    if (!created.ok) throw new Error(created.error);
    await ws.setWorkspaceRevoked(created.workspace.id, true);
    expect(await a.signInWithPassword(`${tag}-dee`, "a long test phrase")).toBeNull();
  });

  it("the owner passcode stops working once the owner has a login", async () => {
    const ws = await import("./workspaces");
    expect(await ws.workspaceForPasscode("owner-code-x", "owner-code-x", true)).toBeNull();
    expect((await ws.workspaceForPasscode("owner-code-x", "owner-code-x", false))?.isOwner).toBe(true);
  });
});

