import { localDay } from "../lib/time";
import { newId } from "../lib/id";
import type { Meeting, MicroStep, Note, Routine, Task } from "./types";

/*
 * A small, realistic week so the design, motion and theme switching can be
 * tried straight away. Every item carries `isSeed`, so it can be cleared
 * without touching anything you added yourself.
 */

export type DataSnapshot = { tasks: Task[]; meetings: Meeting[]; routines: Routine[]; notes: Note[] };

export function sampleData(now = new Date()): DataSnapshot {
  const iso = (d: Date) => d.toISOString();
  const at = (dayOffset: number, h: number, m = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() + dayOffset);
    d.setHours(h, m, 0, 0);
    return d;
  };
  let number = 0;
  let order = 0;
  const stamp = iso(now);

  const task = (t: Partial<Task> & Pick<Task, "title" | "area">, steps: [string, boolean][] = []): Task => {
    const id = newId();
    return {
      id,
      number: ++number,
      status: "backlog",
      project: null,
      label: null,
      firstStep: null,
      leftOff: null,
      notes: null,
      doneAt: null,
      sortOrder: order++,
      createdAt: stamp,
      updatedAt: stamp,
      isSeed: true,
      ...t,
      steps: steps.map(([text, done], i): MicroStep => ({ id: newId(), taskId: id, text, done, sortOrder: i })),
    };
  };

  const tasks: Task[] = [
    task(
      {
        title: "Fix session cookie not clearing on lock",
        area: "dev",
        project: "moontracker",
        status: "active",
        firstStep: "Open the auth file and log the cookie options",
        leftOff: "Suspect the path option differs between set and delete. Check the Set-Cookie header in the network tab.",
      },
      [
        ["Reproduce in a private window", true],
        ["Compare Set-Cookie on unlock vs lock", false],
        ["Add a regression check", false],
      ],
    ),
    task({ title: "Kanban: keyboard move between columns", area: "dev", project: "moontracker", firstStep: "Write down the three shortcuts on a sticky note" }),
    task(
      {
        title: "Migrate image uploads to signed URLs",
        area: "dev",
        project: "client-api",
        status: "blocked",
        firstStep: "Reply to Priya asking for the bucket policy",
        leftOff: "Waiting on infra for the bucket policy. Draft PR is open with the client half done.",
      },
      [
        ["Generate signed URL on the server", true],
        ["Swap the upload call in the dashboard", true],
        ["Expire URLs after 10 minutes", false],
      ],
    ),
    task(
      { title: "Rate-limit the /search endpoint", area: "dev", project: "client-api", status: "active", firstStep: "Find where the search handler is registered" },
      [
        ["Pick a limit with Sam", false],
        ["Add middleware", false],
      ],
    ),
    task({ title: "Write the case study for the booking flow", area: "dev", project: "portfolio-site", firstStep: "Paste three screenshots into a blank doc" }),
    task({ title: "Swap hero image for a lighter WebP", area: "dev", project: "portfolio-site", status: "done", doneAt: iso(at(-1, 16)) }),

    task({ title: "Ship the cookie fix", area: "today", firstStep: "Open the failing case in a private window" }),
    task({ title: "Book the dentist", area: "today", firstStep: "Find the clinic's number in old emails" }),
    task({ title: "Review Sam's search PR", area: "today", firstStep: "Read only the description first" }),

    task({ title: "Idea: show the next meeting in the browser tab title", area: "inbox" }),
    task({ title: "Bug: focus ring clipped on the board view", area: "inbox" }),
    task({ title: "Pick up the parcel from the post office", area: "inbox" }),
    task({ title: "Ask Lena about the Thursday sync agenda", area: "inbox" }),

    task({ title: "Renew passport photos", area: "life", label: "admin" }),
    task({ title: "Return the linen sheets", area: "life", label: "errand" }),
    task({ title: "Pay the electricity bill", area: "life", label: "admin" }),
    task({ title: "Buy oat milk and lemons", area: "life", label: "errand" }),
  ];

  const routines: Routine[] = (
    [
      ["Morning meds", "with breakfast"],
      ["Refill the water bottle", "twice before lunch"],
      ["Ten-minute tidy", "desk only"],
      ["Step outside", "even for five minutes"],
      ["Wind down", "screens away by 22:30"],
    ] as const
  ).map(([title, hint], i) => ({
    id: newId(),
    title,
    hint,
    sortOrder: i,
    lastDoneDay: i === 0 ? localDay(now) : null,
    isSeed: true,
  }));

  const notes: Note[] = (
    [
      ["Gift ideas for Mum", "The ceramic planter from the market stall.\nA linen apron, sage or oat."],
      ["Apartment", "Landlord said the radiator gets bled next Tuesday morning."],
      ["Books to borrow", "Four Thousand Weeks\nThe Remains of the Day"],
    ] as const
  ).map(([title, body]) => ({ id: newId(), title, body, createdAt: stamp, updatedAt: stamp, isSeed: true }));

  const meeting = (title: string, start: Date, mins: number, extra: Partial<Meeting> = {}, actions: string[] = []): Meeting => {
    const id = newId();
    return {
      id,
      title,
      startsAt: iso(start),
      endsAt: iso(new Date(start.getTime() + mins * 60_000)),
      link: null,
      prep: null,
      notes: null,
      isSeed: true,
      ...extra,
      actions: actions.map((text, i) => ({ id: newId(), meetingId: id, text, taskId: null, taskArea: null, sortOrder: i })),
    };
  };

  const meetings: Meeting[] = [
    meeting("Standup", at(0, 9, 30), 15, {
      link: "https://meet.example.com/standup",
      prep: "Yesterday: cookie bug repro.\nToday: ship the fix.\nBlocked: bucket policy.",
    }),
    meeting(
      "Design review — booking flow",
      at(0, 14),
      45,
      {
        link: "https://meet.example.com/design-review",
        prep: "Walk through the empty states.\nAsk whether the date picker should default to today.",
        notes: "Lena prefers the softer empty state copy.\nKeep the stepper, drop the progress bar.",
      },
      ["Update empty state copy", "Remove the progress bar from step 2"],
    ),
    meeting("1:1 with Sam", at(0, 16, 30), 30, { prep: "Search rate limits: what number feels right?\nTime off in January." }),
    meeting(
      "Client sync — uploads",
      at(1, 11),
      30,
      { link: "https://meet.example.com/client-sync", prep: "Status of signed URLs.\nWhat we need from infra." },
      ["Send Priya the bucket policy draft"],
    ),
    meeting("Thursday planning", at(2, 10), 60, { link: "https://meet.example.com/planning" }),
    meeting("Therapy", at(3, 18), 50, { prep: "The thing about deadlines." }),
  ];

  return { tasks, meetings, routines, notes };
}
