import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

/** Custom colour palettes saved from the Appearance drawer. Built-ins live in code. */
export const palettes = sqliteTable("palettes", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** JSON: { canvas, surface, muted, ink, accent, warm } */
  colors: text("colors", { mode: "json" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

/** Custom font pairings. Built-ins live in code. */
export const typographies = sqliteTable("typographies", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** JSON: { display, body, mono } */
  fonts: text("fonts", { mode: "json" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

/** Small key/value store for app-wide settings (active theme, etc.). */
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});
