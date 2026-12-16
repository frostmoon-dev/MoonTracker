/*
 * Usage: npm run hash-password
 * Prompts for the vault password (input hidden) and prints the two lines
 * to paste into .env, or into Vercel's environment variables.
 */
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline";
import { hashPassword } from "../server/auth/password.js";

function ask(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let muted = false;
    const write = (rl as unknown as { _writeToOutput: (s: string) => void });
    const original = write._writeToOutput.bind(rl);
    write._writeToOutput = (s: string) => (muted ? undefined : original(s));
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
    muted = true;
  });
}

async function readPassword() {
  if (!process.stdin.isTTY) {
    // Piped input, e.g. `echo "pw" | npm run hash-password`.
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks).toString("utf8").replace(/\r?\n$/, "");
  }
  const first = await ask("Vault password: ");
  const second = await ask("Once more: ");
  if (first !== second) {
    console.error("Those did not match. Nothing was generated.");
    process.exit(1);
  }
  return first;
}

const password = await readPassword();
if (password.length < 8) {
  console.error("Use at least 8 characters.");
  process.exit(1);
}

console.log("\nAdd these to .env (and to your Vercel project's environment variables):\n");
console.log(`APP_PASSWORD_HASH=${await hashPassword(password)}`);
console.log(`SESSION_SECRET=${randomBytes(32).toString("base64url")}\n`);
