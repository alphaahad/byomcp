import { describe, expect, it } from "vitest";
import { USERNAME_RE, normalizeUsername, passwordProblem, usernameProblem } from "./accounts";

describe("usernames", () => {
  it("are stored trimmed and lowercase", () => {
    expect(normalizeUsername("  Ahad_N  ")).toBe("ahad_n");
  });
  it("accept letters, numbers, - and _ (3–30, starting with a letter or number)", () => {
    for (const ok of ["abc", "ahad-n", "a_1", "x".repeat(30), "Ahad"]) expect(usernameProblem(ok)).toBeNull();
  });
  it("refuse short, long, odd characters, leading symbols and reserved names", () => {
    expect(usernameProblem("ab")).toMatch(/at least 3/);
    expect(usernameProblem("x".repeat(31))).toMatch(/at most 30/);
    expect(usernameProblem("ahad n")).toMatch(/only letters/);
    expect(usernameProblem("ahad@x")).toMatch(/only letters/);
    expect(usernameProblem("_ahad")).toMatch(/only letters/);
    expect(usernameProblem("Admin")).toMatch(/reserved/);
  });
  it("match the database check", () => {
    expect(USERNAME_RE.source).toBe("^[a-z0-9][a-z0-9_-]{2,29}$");
  });
});

describe("passwords", () => {
  it("need at least 10 characters", () => {
    expect(passwordProblem("short")).toMatch(/at least 10/);
    expect(passwordProblem("a long enough phrase")).toBeNull();
  });
  it("can't contain the username, be spaces, or repeat one character", () => {
    expect(passwordProblem("hello-ahadn-123", "Ahadn")).toMatch(/username/);
    expect(passwordProblem("          ")).toMatch(/spaces/);
    expect(passwordProblem("aaaaaaaaaaaa")).toMatch(/repeated/);
  });
  it("have a maximum length", () => {
    expect(passwordProblem("x".repeat(129) + "y")).toMatch(/at most 128/);
  });
});
