import { existsSync } from "node:fs";

// Load .env before anything reads process.env (Node 22+ built-in).
if (existsSync(".env")) process.loadEnvFile(".env");

const { serve } = await import("@hono/node-server");
const { Hono } = await import("hono");
const { runMigrations, DATABASE_PATH } = await import("./db/client.ts");
const { appearance } = await import("./routes/appearance.ts");

runMigrations();

const app = new Hono()
  .basePath("/api")
  .get("/health", (c) => c.json({ ok: true }))
  .route("/appearance", appearance);

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: "Something went wrong on the local API" }, 500);
});

const port = Number(process.env.API_PORT ?? 8787);
// Bind to loopback only: this is a private, local-first app.
serve({ fetch: app.fetch, port, hostname: "127.0.0.1" }, (info) => {
  console.log(`[api] listening on http://127.0.0.1:${info.port} · db ${DATABASE_PATH}`);
});

export type AppType = typeof app;
