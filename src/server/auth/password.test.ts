import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("password hashing", () => {
  it("verifies the right password and refuses a wrong one", async () => {
    const { hashPassword, verifyPassword } = await import("./password");
    const hash = await hashPassword("correct horse battery");
    expect(hash).toMatch(/^scrypt\$15\$8\$1\$[\w-]+\$[\w-]+$/);
    expect(hash).not.toContain("correct horse");
    expect(await verifyPassword("correct horse battery", hash)).toBe(true);
    expect(await verifyPassword("correct horse batterY", hash)).toBe(false);
  });

  it("salts every hash", async () => {
    const { hashPassword } = await import("./password");
    expect(await hashPassword("same password here")).not.toBe(await hashPassword("same password here"));
  });

  it("never matches a missing, malformed or tampered hash", async () => {
    const { hashPassword, verifyPassword } = await import("./password");
    const hash = await hashPassword("a good password");
    expect(await verifyPassword("a good password", null)).toBe(false);
    expect(await verifyPassword("a good password", "plain-text")).toBe(false);
    expect(await verifyPassword("a good password", hash.replace("scrypt$15", "scrypt$30"))).toBe(false); // absurd cost refused
    const parts = hash.split("$");
    parts[5] = Buffer.alloc(32, 1).toString("base64url");
    expect(await verifyPassword("a good password", parts.join("$"))).toBe(false);
  });

  it("makes one-time passwords that are long and varied", async () => {
    const { temporaryPassword } = await import("./password");
    const a = temporaryPassword();
    expect(a).toMatch(/^[a-zA-Z2-9]{16}$/);
    expect(a).not.toMatch(/[01ilIoO]/);
    expect(new Set(Array.from({ length: 50 }, temporaryPassword)).size).toBe(50);
  });
});

describe("sessions carry when they were issued", () => {
  it("so a password change can refuse older ones", async () => {
    const { createSessionValue, readSessionValue, SESSION_TTL_MS } = await import("./session");
    const secrets = { encryptionKey: Buffer.alloc(32, 7).toString("base64"), passcode: "p" };
    const id = "00000000-0000-4000-8000-000000000001";
    const value = createSessionValue(secrets, id, 1_000_000);
    expect(readSessionValue(value, secrets, 1_000_001)).toEqual({ workspaceId: id, issuedAt: 1_000_000 });
    expect(readSessionValue(value, secrets, 1_000_000 + SESSION_TTL_MS + 1)).toBeNull();
  });
});
