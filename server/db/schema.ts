import { sqliteTable, text, integer, primaryKey, index } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

const now = sql`(unixepoch() * 1000)`;
const createdAt = () => integer("created_at", { mode: "timestamp_ms" }).notNull().default(now);
const updatedAt = () => integer("updated_at", { mode: "timestamp_ms" }).notNull().default(now);
/** Rows inserted by `npm run db:seed`, so `npm run db:wipe-seed` can remove exactly those. */
const isSeed = () => integer("is_seed", { mode: "boolean" }).notNull().default(false);

/* ------------------------------------------------------------------ *
 * Appearance
 * ------------------------------------------------------------------ */

/** Custom colour palettes saved from the Appearance drawer. Built-ins live in code. */
export const palettes = sqliteTable("palettes", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** JSON: { canvas, surface, muted, ink, accent, warm } */
  colors: text("colors", { mode: "json" }).notNull(),
  createdAt: createdAt(),
});

/** Custom font pairings. Built-ins live in code. */
export const typographies = sqliteTable("typographies", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** JSON: { display, body, mono } */
  fonts: text("fonts", { mode: "json" }).notNull(),
  createdAt: createdAt(),
});

/** Small key/value store for app-wide settings (active theme, etc.). */
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).notNull(),
  updatedAt: updatedAt(),
});

/* ------------------------------------------------------------------ *
 * Tasks — one table for Inbox, Today anchors, Dev and Life.
 * `area` says where it lives; triage just changes the area.
 * ------------------------------------------------------------------ */

export const AREAS = ["inbox", "today", "dev", "life"] as const;
export type Area = (typeof AREAS)[number];

export const DEV_STATUSES = ["backlog", "active", "blocked", "done"] as const;
export type DevStatus = (typeof DEV_STATUSES)[number];

export const tasks = sqliteTable(
  "tasks",
  {
    id: text("id").primaryKey(),
    /** Small human number, shown as DEV-12 in the Dev workspace. */
    number: integer("number").notNull(),
    title: text("title").notNull(),
    area: text("area", { enum: AREAS }).notNull().default("inbox"),
    /** Dev workflow column. Kept in step with `doneAt` for every area. */
    status: text("status", { enum: DEV_STATUSES }).notNull().default("backlog"),
    /** Project / repo for Dev tasks. */
    project: text("project"),
    /** Small cocoa pill, e.g. "errand" or "admin" in Life. */
    label: text("label"),
    /** The first 2-minute step: lowers the cost of starting. */
    firstStep: text("first_step"),
    /** Context-recovery note for coming back after a detour. */
    leftOff: text("left_off"),
    notes: text("notes"),
    doneAt: integer("done_at", { mode: "timestamp_ms" }),
    sortOrder: integer("sort_order").notNull().default(0),
    isSeed: isSeed(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("tasks_area_idx").on(t.area)],
);

export const microSteps = sqliteTable(
  "micro_steps",
  {
    id: text("id").primaryKey(),
    taskId: text("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    done: integer("done", { mode: "boolean" }).notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    isSeed: isSeed(),
    createdAt: createdAt(),
  },
  (t) => [index("micro_steps_task_idx").on(t.taskId)],
);

/* ------------------------------------------------------------------ *
 * Meetings
 * ------------------------------------------------------------------ */

export const meetings = sqliteTable(
  "meetings",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    startsAt: integer("starts_at", { mode: "timestamp_ms" }).notNull(),
    endsAt: integer("ends_at", { mode: "timestamp_ms" }).notNull(),
    link: text("link"),
    prep: text("prep"),
    notes: text("notes"),
    isSeed: isSeed(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("meetings_starts_idx").on(t.startsAt)],
);

export const actionItems = sqliteTable(
  "action_items",
  {
    id: text("id").primaryKey(),
    meetingId: text("meeting_id")
      .notNull()
      .references(() => meetings.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    /** Set once the item has been turned into a Dev or Life task. */
    taskId: text("task_id"),
    taskArea: text("task_area", { enum: AREAS }),
    sortOrder: integer("sort_order").notNull().default(0),
    isSeed: isSeed(),
    createdAt: createdAt(),
  },
  (t) => [index("action_items_meeting_idx").on(t.meetingId)],
);

/* ------------------------------------------------------------------ *
 * Life — soft routines and notes
 * ------------------------------------------------------------------ */

export const routines = sqliteTable("routines", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  /** Optional gentle hint, e.g. "with breakfast". */
  hint: text("hint"),
  sortOrder: integer("sort_order").notNull().default(0),
  isSeed: isSeed(),
  createdAt: createdAt(),
});

/**
 * One row per routine per local day it was done. A new day simply has
 * no rows yet, so the checklist resets every morning with no streaks.
 */
export const routineChecks = sqliteTable(
  "routine_checks",
  {
    routineId: text("routine_id")
      .notNull()
      .references(() => routines.id, { onDelete: "cascade" }),
    /** Local calendar day, YYYY-MM-DD. */
    day: text("day").notNull(),
    isSeed: isSeed(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.routineId, t.day] })],
);

export const notes = sqliteTable("notes", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  isSeed: isSeed(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export type Task = typeof tasks.$inferSelect;
export type MicroStep = typeof microSteps.$inferSelect;
export type Meeting = typeof meetings.$inferSelect;
export type ActionItem = typeof actionItems.$inferSelect;
export type Routine = typeof routines.$inferSelect;
export type Note = typeof notes.$inferSelect;
