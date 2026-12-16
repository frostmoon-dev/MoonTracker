import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
import { ensureDatabase } from "./db/client.js";
import { requireSession } from "./auth/session.js";
import { auth } from "./routes/auth.js";
import { appearance } from "./routes/appearance.js";
import { tasks } from "./routes/tasks.js";
import { meetings } from "./routes/meetings.js";
import { notes, routines } from "./routes/life.js";

/*
 * The whole API as one Hono app. `server/index.ts` serves it locally and
 * `api/index.ts` exposes it as a Vercel Function.
 */
export const app = new Hono().basePath("/api");

app.use("*", secureHeaders({ crossOriginResourcePolicy: "same-origin" }));
app.use("*", bodyLimit({ maxSize: 256 * 1024, onError: (c) => c.json({ error: "That request is too large" }, 413) }));
app.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  await next();
});

// Mutating requests must come from this origin: a cheap CSRF guard on top of SameSite=Lax.
app.use("*", async (c, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method)) {
    const origin = c.req.header("origin");
    const host = c.req.header("x-forwarded-host") ?? c.req.header("host");
    if (origin && host && new URL(origin).host !== host) return c.json({ error: "Cross-site request refused" }, 403);
  }
  await next();
});

app.get("/health", (c) => c.json({ ok: true }));
app.route("/auth", auth);

// Everything below needs an unlocked vault and a ready database.
app.use("*", requireSession);
app.use("*", async (_c, next) => {
  await ensureDatabase();
  await next();
});

app.route("/appearance", appearance);
app.route("/tasks", tasks);
app.route("/meetings", meetings);
app.route("/routines", routines);
app.route("/notes", notes);

app.notFound((c) => c.json({ error: "Not found" }, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: "Something went wrong on the API" }, 500);
});
