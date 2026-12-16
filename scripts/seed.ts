/*
 * Usage: npm run db:seed
 * Fills the database with a small, realistic week so the design, motion
 * and theme switching can be tried straight away. Every row is marked
 * is_seed, so `npm run db:wipe-seed` removes exactly these and nothing else.
 * Running it again replaces the previous seed.
 */
import "./env.js";
import { and, eq, isNull } from "drizzle-orm";
import { wipeSeed } from "./wipe-seed.js";

const { getDb, schema } = await import("../server/db/client.js");
const { ANCHOR_CAP, createTask } = await import("../server/routes/tasks.js");

await wipeSeed();
const db = getDb();
const id = () => crypto.randomUUID();

/* ---------- time helpers (local time) ---------- */
const at = (dayOffset: number, h: number, m = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(h, m, 0, 0);
  return d;
};
const minutes = (d: Date, n: number) => new Date(d.getTime() + n * 60_000);
const localDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/* ---------- Dev ---------- */
type DevSeed = {
  title: string;
  project: string;
  status: "backlog" | "active" | "blocked" | "done";
  firstStep?: string;
  leftOff?: string;
  steps?: [string, boolean][];
};

const dev: DevSeed[] = [
  {
    title: "Fix session cookie not clearing on lock",
    project: "moontracker",
    status: "active",
    firstStep: "Open server/auth/session.ts and log the cookie options",
    leftOff: "Suspect the path option differs between set and delete. Check the Set-Cookie header in the network tab.",
    steps: [
      ["Reproduce in a private window", true],
      ["Compare Set-Cookie on unlock vs lock", false],
      ["Add a regression check", false],
    ],
  },
  {
    title: "Kanban: keyboard move between columns",
    project: "moontracker",
    status: "backlog",
    firstStep: "Write down the three shortcuts on a sticky note",
  },
  {
    title: "Migrate image uploads to signed URLs",
    project: "client-api",
    status: "blocked",
    firstStep: "Reply to Priya asking for the bucket policy",
    leftOff: "Waiting on infra for the bucket policy. Draft PR is open with the client half done.",
    steps: [
      ["Generate signed URL on the server", true],
      ["Swap the upload call in the dashboard", true],
      ["Expire URLs after 10 minutes", false],
    ],
  },
  {
    title: "Rate-limit the /search endpoint",
    project: "client-api",
    status: "active",
    firstStep: "Find where the search handler is registered",
    steps: [
      ["Pick a limit with Sam", false],
      ["Add middleware", false],
    ],
  },
  {
    title: "Write the case study for the booking flow",
    project: "portfolio-site",
    status: "backlog",
    firstStep: "Paste three screenshots into a blank doc",
  },
  {
    title: "Swap hero image for a lighter WebP",
    project: "portfolio-site",
    status: "done",
  },
];

let order = 0;
for (const t of dev) {
  const task = await createTask({
    title: t.title,
    area: "dev",
    status: t.status,
    project: t.project,
    firstStep: t.firstStep ?? null,
    label: null,
    isSeed: true,
  });
  await db
    .update(schema.tasks)
    .set({ leftOff: t.leftOff ?? null, sortOrder: order++ })
    .where(eq(schema.tasks.id, task.id));
  for (const [i, [text, done]] of (t.steps ?? []).entries()) {
    await db.insert(schema.microSteps).values({ id: id(), taskId: task.id, text, done, sortOrder: i, isSeed: true });
  }
}

/* ---------- Today anchors (never past the three-anchor cap) ---------- */
const openNow = await db
  .select({ id: schema.tasks.id })
  .from(schema.tasks)
  .where(and(eq(schema.tasks.area, "today"), isNull(schema.tasks.doneAt)));
const anchorRoom = Math.max(0, ANCHOR_CAP - openNow.length);
for (const [title, firstStep] of ([
  ["Ship the cookie fix", "Open the failing case in a private window"],
  ["Book the dentist", "Find the clinic's number in old emails"],
  ["Review Sam's search PR", "Read only the description first"],
] as const).slice(0, anchorRoom)) {
  await createTask({ title, area: "today", firstStep, project: null, label: null, isSeed: true });
}

/* ---------- Inbox ---------- */
for (const title of [
  "Idea: show the next meeting in the browser tab title",
  "Bug: focus ring clipped on the board view",
  "Pick up the parcel from the post office",
  "Ask Lena about the Thursday sync agenda",
]) {
  await createTask({ title, area: "inbox", project: null, label: null, firstStep: null, isSeed: true });
}

/* ---------- Life ---------- */
for (const [title, label] of [
  ["Renew passport photos", "admin"],
  ["Return the linen sheets", "errand"],
  ["Pay the electricity bill", "admin"],
  ["Buy oat milk and lemons", "errand"],
] as const) {
  await createTask({ title, area: "life", label, project: null, firstStep: null, isSeed: true });
}

const routineSeeds: [string, string | null][] = [
  ["Morning meds", "with breakfast"],
  ["Refill the water bottle", "twice before lunch"],
  ["Ten-minute tidy", "desk only"],
  ["Step outside", "even for five minutes"],
  ["Wind down", "screens away by 22:30"],
];
for (const [i, [title, hint]] of routineSeeds.entries()) {
  const rid = id();
  await db.insert(schema.routines).values({ id: rid, title, hint, sortOrder: i, isSeed: true });
  if (i === 0) await db.insert(schema.routineChecks).values({ routineId: rid, day: localDay(), isSeed: true });
}

for (const [title, body] of [
  ["Gift ideas for Mum", "The ceramic planter from the market stall.\nA linen apron, sage or oat."],
  ["Apartment", "Landlord said the radiator gets bled next Tuesday morning."],
  ["Books to borrow", "Four Thousand Weeks\nThe Remains of the Day"],
] as const) {
  await db.insert(schema.notes).values({ id: id(), title, body, isSeed: true });
}

/* ---------- Meetings (this week) ---------- */
type MeetingSeed = { title: string; start: Date; mins: number; link?: string; prep?: string; notes?: string; actions?: string[] };
const meetingSeeds: MeetingSeed[] = [
  {
    title: "Standup",
    start: at(0, 9, 30),
    mins: 15,
    link: "https://meet.example.com/standup",
    prep: "Yesterday: cookie bug repro.\nToday: ship the fix.\nBlocked: bucket policy.",
  },
  {
    title: "Design review — booking flow",
    start: at(0, 14, 0),
    mins: 45,
    link: "https://meet.example.com/design-review",
    prep: "Walk through the empty states.\nAsk whether the date picker should default to today.",
    notes: "Lena prefers the softer empty state copy.\nKeep the stepper, drop the progress bar.",
    actions: ["Update empty state copy", "Remove the progress bar from step 2"],
  },
  {
    title: "1:1 with Sam",
    start: at(0, 16, 30),
    mins: 30,
    prep: "Search rate limits: what number feels right?\nTime off in January.",
  },
  {
    title: "Client sync — uploads",
    start: at(1, 11, 0),
    mins: 30,
    link: "https://meet.example.com/client-sync",
    prep: "Status of signed URLs.\nWhat we need from infra.",
    actions: ["Send Priya the bucket policy draft"],
  },
  { title: "Thursday planning", start: at(2, 10, 0), mins: 60, link: "https://meet.example.com/planning" },
  { title: "Therapy", start: at(3, 18, 0), mins: 50, prep: "The thing about deadlines." },
];

for (const m of meetingSeeds) {
  const mid = id();
  await db.insert(schema.meetings).values({
    id: mid,
    title: m.title,
    startsAt: m.start,
    endsAt: minutes(m.start, m.mins),
    link: m.link ?? null,
    prep: m.prep ?? null,
    notes: m.notes ?? null,
    isSeed: true,
  });
  for (const [i, text] of (m.actions ?? []).entries()) {
    await db.insert(schema.actionItems).values({ id: id(), meetingId: mid, text, sortOrder: i, isSeed: true });
  }
}

console.log("Seeded a small, realistic week. Remove it any time with `npm run db:wipe-seed`.");
