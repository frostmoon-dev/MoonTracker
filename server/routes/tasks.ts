import { Hono } from "hono";
import { z } from "zod";
import { and, asc, eq, inArray, isNull, max } from "drizzle-orm";
import { getDb, schema } from "../db/client.js";
import { AREAS, DEV_STATUSES, type Task } from "../db/schema.js";
import { newId, nullableText, parseBody } from "./util.js";

/** Today never holds more than three open anchors. */
export const ANCHOR_CAP = 3;

const createSchema = z.object({
  title: z.string().trim().min(1).max(500),
  area: z.enum(AREAS).default("inbox"),
  status: z.enum(DEV_STATUSES).optional(),
  project: nullableText(z, 80).optional(),
  label: nullableText(z, 40).optional(),
  firstStep: nullableText(z, 500).optional(),
});

const patchSchema = z
  .object({
    title: z.string().trim().min(1).max(500),
    area: z.enum(AREAS),
    status: z.enum(DEV_STATUSES),
    project: nullableText(z, 80),
    label: nullableText(z, 40),
    firstStep: nullableText(z, 500),
    leftOff: nullableText(z, 4000),
    notes: nullableText(z, 8000),
    done: z.boolean(),
    sortOrder: z.number().int(),
  })
  .partial();

const stepSchema = z.object({ text: z.string().trim().min(1).max(300) });
const stepPatchSchema = z
  .object({ text: z.string().trim().min(1).max(300), done: z.boolean(), sortOrder: z.number().int() })
  .partial();

export type TaskWithSteps = Task & { steps: (typeof schema.microSteps.$inferSelect)[] };

async function withSteps(rows: Task[]): Promise<TaskWithSteps[]> {
  if (rows.length === 0) return [];
  const steps = await getDb()
    .select()
    .from(schema.microSteps)
    .where(inArray(schema.microSteps.taskId, rows.map((r) => r.id)))
    .orderBy(asc(schema.microSteps.sortOrder), asc(schema.microSteps.createdAt));
  return rows.map((r) => ({ ...r, steps: steps.filter((s) => s.taskId === r.id) }));
}

async function getTask(id: string) {
  const row = await getDb().select().from(schema.tasks).where(eq(schema.tasks.id, id)).get();
  return row ? (await withSteps([row]))[0] : null;
}

async function openAnchorCount(excludeId?: string) {
  const rows = await getDb()
    .select({ id: schema.tasks.id })
    .from(schema.tasks)
    .where(and(eq(schema.tasks.area, "today"), isNull(schema.tasks.doneAt)));
  return rows.filter((r) => r.id !== excludeId).length;
}

const capReached = { error: "Today already holds three anchors. Finish or release one first." };

export async function createTask(input: z.infer<typeof createSchema> & { isSeed?: boolean }) {
  const db = getDb();
  const top = await db.select({ n: max(schema.tasks.number) }).from(schema.tasks).get();
  const id = newId();
  const status = input.status ?? "backlog";
  await db.insert(schema.tasks).values({
    id,
    number: (top?.n ?? 0) + 1,
    title: input.title,
    area: input.area,
    status,
    project: input.project ?? null,
    label: input.label ?? null,
    firstStep: input.firstStep ?? null,
    doneAt: status === "done" ? new Date() : null,
    sortOrder: Date.now(),
    isSeed: input.isSeed ?? false,
  });
  return (await getTask(id))!;
}

export const tasks = new Hono()
  .get("/", async (c) => {
    const area = c.req.query("area");
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.tasks)
      .where(area && (AREAS as readonly string[]).includes(area) ? eq(schema.tasks.area, area as Task["area"]) : undefined)
      .orderBy(asc(schema.tasks.sortOrder), asc(schema.tasks.createdAt));
    return c.json(await withSteps(rows));
  })
  .post("/", async (c) => {
    const body = await parseBody(c, createSchema);
    if (!body.ok) return body.res;
    if (body.data.area === "today" && (await openAnchorCount()) >= ANCHOR_CAP) return c.json(capReached, 409);
    return c.json(await createTask(body.data), 201);
  })
  .patch("/:id", async (c) => {
    const id = c.req.param("id");
    const body = await parseBody(c, patchSchema);
    if (!body.ok) return body.res;
    const current = await getTask(id);
    if (!current) return c.json({ error: "Not found" }, 404);

    const { done, ...rest } = body.data;
    const next: Partial<typeof schema.tasks.$inferInsert> = { ...rest, updatedAt: new Date() };

    // Moving into Today, or re-opening a Today task, respects the cap.
    const willBeOpenAnchor =
      (rest.area ?? current.area) === "today" &&
      (done === false || (done === undefined && rest.status !== "done" && !current.doneAt));
    const isOpenAnchor = current.area === "today" && !current.doneAt;
    if (willBeOpenAnchor && !isOpenAnchor && (await openAnchorCount(id)) >= ANCHOR_CAP) {
      return c.json(capReached, 409);
    }

    // Keep `done` and the Dev status in step with each other.
    if (done === true || rest.status === "done") {
      next.doneAt = current.doneAt ?? new Date();
      next.status = "done";
    } else if (done === false || rest.status) {
      next.doneAt = null;
      if (!rest.status && current.status === "done") next.status = "active";
    }
    if (rest.area && rest.area !== current.area) next.sortOrder = Date.now();

    await getDb().update(schema.tasks).set(next).where(eq(schema.tasks.id, id));
    return c.json(await getTask(id));
  })
  .delete("/:id", async (c) => {
    const id = c.req.param("id");
    const db = getDb();
    await db.delete(schema.microSteps).where(eq(schema.microSteps.taskId, id));
    await db.update(schema.actionItems).set({ taskId: null, taskArea: null }).where(eq(schema.actionItems.taskId, id));
    await db.delete(schema.tasks).where(eq(schema.tasks.id, id));
    return c.json({ ok: true });
  })
  .post("/:id/steps", async (c) => {
    const taskId = c.req.param("id");
    const body = await parseBody(c, stepSchema);
    if (!body.ok) return body.res;
    if (!(await getTask(taskId))) return c.json({ error: "Not found" }, 404);
    await getDb().insert(schema.microSteps).values({ id: newId(), taskId, text: body.data.text, sortOrder: Date.now() });
    return c.json(await getTask(taskId), 201);
  })
  .patch("/:id/steps/:stepId", async (c) => {
    const body = await parseBody(c, stepPatchSchema);
    if (!body.ok) return body.res;
    await getDb()
      .update(schema.microSteps)
      .set(body.data)
      .where(and(eq(schema.microSteps.id, c.req.param("stepId")), eq(schema.microSteps.taskId, c.req.param("id"))));
    return c.json(await getTask(c.req.param("id")));
  })
  .delete("/:id/steps/:stepId", async (c) => {
    await getDb()
      .delete(schema.microSteps)
      .where(and(eq(schema.microSteps.id, c.req.param("stepId")), eq(schema.microSteps.taskId, c.req.param("id"))));
    return c.json(await getTask(c.req.param("id")));
  });
