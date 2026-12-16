/* Usage: npm run db:migrate — applies migrations to DATABASE_URL (or the local file). */
import "./env.js";
const { databaseUrl, ensureDatabase } = await import("../server/db/client.js");
await ensureDatabase();
console.log(`Migrations applied · ${databaseUrl()}`);
