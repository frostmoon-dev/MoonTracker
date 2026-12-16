import type { Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import * as schema from "./schema.js";

/*
 * libSQL speaks SQLite. Locally it is a plain file (data/moontracker.db).
 * On Vercel, set DATABASE_URL (+ DATABASE_AUTH_TOKEN) to a hosted libSQL
 * database such as Turso, because serverless disks are not persistent.
 */

type DB = LibSQLDatabase<typeof schema>;

let client: Client | null = null;
let database: DB | null = null;
let ready: Promise<void> | null = null;

export function databaseUrl() {
  const url = process.env.DATABASE_URL?.trim();
  if (url) return url;
  if (process.env.VERCEL) {
    throw new Error(
      "DATABASE_URL is not set. Serverless disks are not persistent, so point it at a hosted libSQL database.",
    );
  }
  return `file:${resolve(process.env.DATABASE_PATH ?? "data/moontracker.db")}`;
}

/** The ready database. `ensureDatabase()` must have resolved first (the API middleware does this). */
export function getDb(): DB {
  if (!database) throw new Error("Database not initialised: await ensureDatabase() first.");
  return database;
}

async function connect() {
  const url = databaseUrl();
  const authToken = process.env.DATABASE_AUTH_TOKEN || undefined;
  if (url.startsWith("file:")) {
    mkdirSync(dirname(url.slice("file:".length)), { recursive: true });
    const { createClient } = await import("@libsql/client");
    return createClient({ url });
  }
  // Remote libSQL: the pure-JS client, so serverless bundles need no native module.
  const { createClient } = await import("@libsql/client/web");
  return createClient({ url, authToken });
}

/** Connect and apply pending migrations once per process. Safe to call on every request. */
export function ensureDatabase() {
  ready ??= (async () => {
    client = await connect();
    database = drizzle(client, { schema });
    await client.execute("PRAGMA foreign_keys = ON");
    await migrate(database, { migrationsFolder: join(process.cwd(), "server/db/migrations") });
  })().catch((err) => {
    ready = null; // let the next request retry
    throw err;
  });
  return ready;
}

export { schema };
