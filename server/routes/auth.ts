import { Hono } from "hono";
import { z } from "zod";
import { verifyPassword } from "../auth/password.js";
import { endSession, hasSession, startSession } from "../auth/session.js";

const unlockSchema = z.object({ password: z.string().min(1).max(512) });

/* Gentle brake on guessing: each failed attempt adds a little delay. */
let failures = 0;
let lastFailure = 0;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const auth = new Hono()
  .get("/session", async (c) => c.json({ unlocked: await hasSession(c) }))
  .post("/unlock", async (c) => {
    const body = unlockSchema.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: "Enter your password" }, 400);

    const hash = process.env.APP_PASSWORD_HASH?.trim();
    if (!hash) return c.json({ error: "APP_PASSWORD_HASH is not configured" }, 500);

    if (Date.now() - lastFailure > 15 * 60 * 1000) failures = 0;

    if (!(await verifyPassword(body.data.password, hash))) {
      failures += 1;
      lastFailure = Date.now();
      await sleep(Math.min(250 * 2 ** Math.min(failures, 5), 8000));
      return c.json({ error: "That isn't it" }, 401);
    }

    failures = 0;
    await startSession(c);
    return c.json({ unlocked: true });
  })
  .post("/lock", (c) => {
    endSession(c);
    return c.json({ unlocked: false });
  });
