/**
 * Give the owner workspace a username and password (run once, then any time to change them).
 *
 *   node scripts/set-owner-login.mts
 *
 * It asks for the username and password in the terminal, so the password is never
 * in your shell history, a file or a chat. After this, APP_PASSCODE no longer opens
 * the owner workspace, and every existing owner session is signed out.
 */
import { createInterface } from "node:readline";
import { existsSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { normalizeUsername, passwordProblem, usernameProblem } from "../src/lib/accounts.ts";

if (!process.env.DATABASE_URL && existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!process.env.DATABASE_URL) {
  console.error("Set DATABASE_URL in .env.local first.");
  process.exit(1);
}

/** Ask a question; with hidden = true, typed characters aren't echoed. */
function ask(question: string, hidden = false): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      const write = (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput.bind(rl);
      (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => write(s.startsWith(question) ? s : "");
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer);
    });
  });
}

const username = normalizeUsername(await ask("Owner username: "));
const uProblem = usernameProblem(username);
if (uProblem) {
  console.error(uProblem);
  process.exit(1);
}
const password = await ask("New password (hidden): ", true);
const pProblem = passwordProblem(password, username);
if (pProblem) {
  console.error(pProblem);
  process.exit(1);
}
if ((await ask("Same password again (hidden): ", true)) !== password) {
  console.error("The two passwords don't match. Nothing was changed.");
  process.exit(1);
}

// Same scheme as src/server/auth/password.ts (scrypt, N = 2^15, r = 8, p = 1).
const { randomBytes, scryptSync } = await import("node:crypto");
const salt = randomBytes(16);
const key = scryptSync(password.normalize("NFKC"), salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 128 * 2 ** 15 * 8 * 2 });
const hash = ["scrypt", 15, 8, 1, salt.toString("base64url"), key.toString("base64url")].join("$");

const sql = neon(process.env.DATABASE_URL);
const taken = (await sql`select 1 from workspaces where username = ${username} and not is_owner`) as unknown[];
if (taken.length) {
  console.error(`The username "${username}" is already used by another account. Pick another.`);
  process.exit(1);
}
const updated = (await sql`
  update workspaces set username = ${username}, password_hash = ${hash}, sessions_valid_after = now()
  where is_owner returning label`) as { label: string }[];
if (!updated.length) {
  console.error("No owner workspace found. Run the migrations first.");
  process.exit(1);
}
console.log(`Done. Sign in as "${username}" with your new password. APP_PASSCODE no longer opens the owner workspace.`);
