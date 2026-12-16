import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as schema from "./schema.ts";

const here = dirname(fileURLToPath(import.meta.url));
export const DATABASE_PATH = resolve(process.env.DATABASE_PATH ?? "data/moontracker.db");

mkdirSync(dirname(DATABASE_PATH), { recursive: true });

const sqlite = new Database(DATABASE_PATH);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite, { schema });

/** Apply any pending migrations. Safe to call on every boot. */
export function runMigrations() {
  migrate(db, { migrationsFolder: resolve(here, "migrations") });
}

export { schema };
