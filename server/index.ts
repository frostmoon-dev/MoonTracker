/*
 * Local development server. Loads .env, then serves the shared Hono app
 * on loopback only; Vite proxies /api here.
 */
import { existsSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");

const { serve } = await import("@hono/node-server");
const { app } = await import("./app.js");
const { databaseUrl, ensureDatabase } = await import("./db/client.js");

await ensureDatabase();

if (!process.env.APP_PASSWORD_HASH || !process.env.SESSION_SECRET) {
  console.warn("[api] APP_PASSWORD_HASH or SESSION_SECRET is missing. Run `npm run hash-password` and add both to .env.");
}

const port = Number(process.env.API_PORT ?? 8787);
serve({ fetch: app.fetch, port, hostname: "127.0.0.1" }, (info) => {
  console.log(`[api] http://127.0.0.1:${info.port} · ${databaseUrl()}`);
});
