import { defineConfig } from "drizzle-kit";

// Local file by default; point DATABASE_URL at a hosted libSQL database
// (for example Turso) for deployments.
export default defineConfig({
  dialect: "turso",
  schema: "./server/db/schema.ts",
  out: "./server/db/migrations",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "file:data/moontracker.db",
    authToken: process.env.DATABASE_AUTH_TOKEN,
  },
});
