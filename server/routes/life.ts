import { Hono } from "hono";
import { z } from "zod";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "../db/client.js";
import { newId, nullableText, parseBody } from "./util.js";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Use YYYY-MM-DD" });

const routineSchema = z.object({
  title: z.string().trim().min(1).max(120),
  hint: nullableText(z, 120).optional(),
});
const routinePatch = z
  .object({ title: z.string().trim().min(1).max(120), hint: nullableText(z, 120), sortOrder: z.number().int() })
  .partial();
const checkSchema = z.object({ day, done: z.boolean() });

const noteSchema = z.object({ title: z.string().trim().min(1).max(200), body: z.string().max(20000).default("") });
const notePatch = z.object({ title: z.string().trim().min(1).max(200), body: z.string().max(20000) }).partial();

async function routinesFor(d: string) {
  const db = getDb();
  const rows = await db.select().from(schema.routines).orderBy(asc(schema.routines.sortOrder), asc(schema.routines.createdAt));
  const checks = await db.select().from(schema.routineChecks).where(eq(schema.routineChecks.day, d));
  const done = new Set(checks.map((c) => c.routineId));
  return rows.map((r) => ({ ...r, done: done.has(r.id) }));
}

export const routines = new Hono()
  .get("/", async (c) => {
    const d = day.safeParse(c.req.query("day"));
    if (!d.success) return c.json({ error: "Pass ?day=YYYY-MM-DD" }, 400);
    return c.json(await routinesFor(d.data));
  })
  .post("/", async (c) => {
    const body = await parseBody(c, routineSchema);
    if (!body.ok) return body.res;
    const id = newId();
    await getDb().insert(schema.routines).values({ id, title: body.data.title, hint: body.data.hint ?? null, sortOrder: Date.now() });
    const row = await getDb().select().from(schema.routines).where(eq(schema.routines.id, id)).get();
    return c.json({ ...row, done: false }, 201);
  })
  .patch("/:id", async (c) => {
    const body = await parseBody(c, routinePatch);
    if (!body.ok) return body.res;
    await getDb().update(schema.routines).set(body.data).where(eq(schema.routines.id, c.req.param("id")));
    return c.json(await getDb().select().from(schema.routines).where(eq(schema.routines.id, c.req.param("id"))).get());
  })
  .delete("/:id", async (c) => {
    const id = c.req.param("id");
    await getDb().delete(schema.routineChecks).where(eq(schema.routineChecks.routineId, id));
    await getDb().delete(schema.routines).where(eq(schema.routines.id, id));
    return c.json({ ok: true });
  })
  .put("/:id/check", async (c) => {
    const id = c.req.param("id");
    const body = await parseBody(c, checkSchema);
    if (!body.ok) return body.res;
    const db = getDb();
    if (body.data.done) {
      await db.insert(schema.routineChecks).values({ routineId: id, day: body.data.day }).onConflictDoNothing();
    } else {
      await db
        .delete(schema.routineChecks)
        .where(and(eq(schema.routineChecks.routineId, id), eq(schema.routineChecks.day, body.data.day)));
    }
    return c.json({ id, done: body.data.done });
  });

export const notes = new Hono()
  .get("/", async (c) => c.json(await getDb().select().from(schema.notes).orderBy(desc(schema.notes.updatedAt))))
  .post("/", async (c) => {
    const body = await parseBody(c, noteSchema);
    if (!body.ok) return body.res;
    const id = newId();
    await getDb().insert(schema.notes).values({ id, ...body.data });
    return c.json(await getDb().select().from(schema.notes).where(eq(schema.notes.id, id)).get(), 201);
  })
  .patch("/:id", async (c) => {
    const body = await parseBody(c, notePatch);
    if (!body.ok) return body.res;
    await getDb()
      .update(schema.notes)
      .set({ ...body.data, updatedAt: new Date() })
      .where(eq(schema.notes.id, c.req.param("id")));
    return c.json(await getDb().select().from(schema.notes).where(eq(schema.notes.id, c.req.param("id"))).get());
  })
  .delete("/:id", async (c) => {
    await getDb().delete(schema.notes).where(eq(schema.notes.id, c.req.param("id")));
    return c.json({ ok: true });
  });
