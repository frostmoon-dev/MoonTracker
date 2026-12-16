/* Usage: npm run db:wipe-seed — removes only rows created by the seed script. */
import "./env.js";
import { eq } from "drizzle-orm";

const { getDb, ensureDatabase, schema } = await import("../server/db/client.js");

export async function wipeSeed() {
  await ensureDatabase();
  const db = getDb();
  // Children first, so nothing is left pointing at a removed parent.
  await db.delete(schema.routineChecks).where(eq(schema.routineChecks.isSeed, true));
  await db.delete(schema.microSteps).where(eq(schema.microSteps.isSeed, true));
  await db.delete(schema.actionItems).where(eq(schema.actionItems.isSeed, true));
  await db.delete(schema.routines).where(eq(schema.routines.isSeed, true));
  await db.delete(schema.meetings).where(eq(schema.meetings.isSeed, true));
  await db.delete(schema.notes).where(eq(schema.notes.isSeed, true));
  await db.delete(schema.tasks).where(eq(schema.tasks.isSeed, true));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await wipeSeed();
  console.log("Seed data removed. Anything you created yourself is untouched.");
}
