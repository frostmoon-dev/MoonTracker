import { Hono } from "hono";
import { z } from "zod";
import { and, asc, eq, gte, inArray, lt } from "drizzle-orm";
import { getDb, schema } from "../db/client.js";
import type { Meeting } from "../db/schema.js";
import { createTask } from "./tasks.js";
import { newId, nullableText, parseBody } from "./util.js";

const link = z
  .string()
  .trim()
  .max(2000)
  .nullable()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^https?:\/\//i.test(v), { message: "Links start with https://" });

const base = z.object({
  title: z.string().trim().min(1).max(200),
  startsAt: z.number().int().positive(),
  endsAt: z.number().int().positive(),
  link,
  prep: nullableText(z, 8000),
  notes: nullableText(z, 20000),
});

const createSchema = base
  .partial({ link: true, prep: true, notes: true })
  .refine((m) => m.endsAt > m.startsAt, { message: "End time comes after the start", path: ["endsAt"] });
const patchSchema = base.partial();

const actionSchema = z.object({ text: z.string().trim().min(1).max(300) });
const convertSchema = z.object({ area: z.enum(["dev", "life"]) });

export type MeetingWithActions = Meeting & { actions: (typeof schema.actionItems.$inferSelect)[] };

async function withActions(rows: Meeting[]): Promise<MeetingWithActions[]> {
  if (rows.length === 0) return [];
  const items = await getDb()
    .select()
    .from(schema.actionItems)
    .where(inArray(schema.actionItems.meetingId, rows.map((r) => r.id)))
    .orderBy(asc(schema.actionItems.sortOrder));
  return rows.map((r) => ({ ...r, actions: items.filter((i) => i.meetingId === r.id) }));
}

async function getMeeting(id: string) {
  const row = await getDb().select().from(schema.meetings).where(eq(schema.meetings.id, id)).get();
  return row ? (await withActions([row]))[0] : null;
}

export const meetings = new Hono()
  .get("/", async (c) => {
    const from = Number(c.req.query("from"));
    const to = Number(c.req.query("to"));
    const range =
      Number.isFinite(from) && Number.isFinite(to) && from > 0 && to > from
        ? and(gte(schema.meetings.startsAt, new Date(from)), lt(schema.meetings.startsAt, new Date(to)))
        : undefined;
    const rows = await getDb().select().from(schema.meetings).where(range).orderBy(asc(schema.meetings.startsAt));
    return c.json(await withActions(rows));
  })
  .post("/", async (c) => {
    const body = await parseBody(c, createSchema);
    if (!body.ok) return body.res;
    const id = newId();
    const { startsAt, endsAt, ...rest } = body.data;
    await getDb()
      .insert(schema.meetings)
      .values({ id, ...rest, startsAt: new Date(startsAt), endsAt: new Date(endsAt) });
    return c.json(await getMeeting(id), 201);
  })
  .patch("/:id", async (c) => {
    const id = c.req.param("id");
    const body = await parseBody(c, patchSchema);
    if (!body.ok) return body.res;
    const current = await getMeeting(id);
    if (!current) return c.json({ error: "Not found" }, 404);
    const { startsAt, endsAt, ...rest } = body.data;
    const start = startsAt ?? current.startsAt.getTime();
    const end = endsAt ?? current.endsAt.getTime();
    if (end <= start) return c.json({ error: "End time comes after the start" }, 400);
    await getDb()
      .update(schema.meetings)
      .set({ ...rest, startsAt: new Date(start), endsAt: new Date(end), updatedAt: new Date() })
      .where(eq(schema.meetings.id, id));
    return c.json(await getMeeting(id));
  })
  .delete("/:id", async (c) => {
    const id = c.req.param("id");
    await getDb().delete(schema.actionItems).where(eq(schema.actionItems.meetingId, id));
    await getDb().delete(schema.meetings).where(eq(schema.meetings.id, id));
    return c.json({ ok: true });
  })
  .post("/:id/actions", async (c) => {
    const meetingId = c.req.param("id");
    const body = await parseBody(c, actionSchema);
    if (!body.ok) return body.res;
    if (!(await getMeeting(meetingId))) return c.json({ error: "Not found" }, 404);
    await getDb()
      .insert(schema.actionItems)
      .values({ id: newId(), meetingId, text: body.data.text, sortOrder: Date.now() });
    return c.json(await getMeeting(meetingId), 201);
  })
  .delete("/:id/actions/:actionId", async (c) => {
    await getDb()
      .delete(schema.actionItems)
      .where(and(eq(schema.actionItems.id, c.req.param("actionId")), eq(schema.actionItems.meetingId, c.req.param("id"))));
    return c.json(await getMeeting(c.req.param("id")));
  })
  .post("/:id/actions/:actionId/convert", async (c) => {
    const meetingId = c.req.param("id");
    const body = await parseBody(c, convertSchema);
    if (!body.ok) return body.res;
    const meeting = await getMeeting(meetingId);
    const item = meeting?.actions.find((a) => a.id === c.req.param("actionId"));
    if (!meeting || !item) return c.json({ error: "Not found" }, 404);
    if (item.taskId) return c.json({ meeting, task: null });

    const task = await createTask({
      title: item.text,
      area: body.data.area,
      status: "backlog",
      label: body.data.area === "life" ? "from meeting" : null,
      project: null,
      firstStep: null,
    });
    await getDb()
      .update(schema.actionItems)
      .set({ taskId: task.id, taskArea: body.data.area })
      .where(eq(schema.actionItems.id, item.id));
    await getDb()
      .update(schema.tasks)
      .set({ notes: `From “${meeting.title}”` })
      .where(eq(schema.tasks.id, task.id));
    return c.json({ meeting: await getMeeting(meetingId), task: { ...task, notes: `From “${meeting.title}”` } }, 201);
  });
