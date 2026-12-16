import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { newId } from "../lib/id";
import { localDay } from "../lib/time";
import { toast } from "./ui";
import { sampleData, type DataSnapshot } from "./sample";
import { ANCHOR_CAP, type Area, type Meeting, type MeetingPatch, type Note, type Routine, type Task, type TaskPatch } from "./types";

/*
 * Everything lives in this browser (localStorage). No server, no account:
 * the app works offline, and a backup file moves it between devices.
 */

export const DATA_STORAGE_KEY = "moontracker:data";

type State = DataSnapshot & {
  createTask: (input: { title: string; area: Area; status?: Task["status"]; project?: string | null; label?: string | null }) => Task | null;
  updateTask: (id: string, patch: TaskPatch) => void;
  deleteTask: (id: string) => void;
  addStep: (taskId: string, text: string) => void;
  updateStep: (taskId: string, stepId: string, patch: { text?: string; done?: boolean }) => void;
  deleteStep: (taskId: string, stepId: string) => void;
  triage: (id: string, target: Area | "meetings") => void;

  createMeeting: (startsAt: Date, minutes?: number, title?: string) => Meeting | null;
  updateMeeting: (id: string, patch: MeetingPatch) => void;
  deleteMeeting: (id: string) => void;
  addAction: (meetingId: string, text: string) => void;
  deleteAction: (meetingId: string, actionId: string) => void;
  convertAction: (meetingId: string, actionId: string, area: "dev" | "life") => void;

  toggleRoutine: (id: string, done: boolean) => void;
  createRoutine: (title: string, hint?: string | null) => void;
  deleteRoutine: (id: string) => void;

  createNote: (title: string) => Note | null;
  updateNote: (id: string, patch: { title?: string; body?: string }) => void;
  deleteNote: (id: string) => void;
};

const now = () => new Date().toISOString();
const capReached = "Today already holds three anchors. Finish or release one first.";

/** Writes that fail (storage full, private mode) say so once instead of failing silently. */
let warned = false;
const safeStorage: StateStorage = {
  getItem: (k) => localStorage.getItem(k),
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v);
      warned = false;
    } catch {
      if (!warned) toast("This browser refused to save. Export a backup to keep your changes.");
      warned = true;
    }
  },
  removeItem: (k) => localStorage.removeItem(k),
};

export const openAnchors = (tasks: Task[]) => tasks.filter((t) => t.area === "today" && !t.doneAt);

export const anchorsDoneToday = (tasks: Task[]) => {
  const today = localDay();
  return tasks.filter((t) => t.area === "today" && t.doneAt && localDay(new Date(t.doneAt)) === today);
};

export const isDoneToday = (r: Routine) => r.lastDoneDay === localDay();

const byStart = (a: Meeting, b: Meeting) => a.startsAt.localeCompare(b.startsAt);

export const useData = create<State>()(
  persist(
    (set, get) => {
      const mapTask = (id: string, fn: (t: Task) => Task) =>
        set({ tasks: get().tasks.map((t) => (t.id === id ? { ...fn(t), updatedAt: now() } : t)) });
      const mapMeeting = (id: string, fn: (m: Meeting) => Meeting) =>
        set({ meetings: get().meetings.map((m) => (m.id === id ? fn(m) : m)).sort(byStart) });

      const createTask: State["createTask"] = (input) => {
        if (input.area === "today" && openAnchors(get().tasks).length >= ANCHOR_CAP) {
          toast(capReached);
          return null;
        }
        const status = input.status ?? "backlog";
        const task: Task = {
          id: newId(),
          number: get().tasks.reduce((n, t) => Math.max(n, t.number), 0) + 1,
          title: input.title.trim().slice(0, 500),
          area: input.area,
          status,
          project: input.project?.trim() || null,
          label: input.label?.trim() || null,
          firstStep: null,
          leftOff: null,
          notes: null,
          doneAt: status === "done" ? now() : null,
          sortOrder: Date.now(),
          createdAt: now(),
          updatedAt: now(),
          steps: [],
        };
        set({ tasks: [...get().tasks, task] });
        return task;
      };

      const createMeeting: State["createMeeting"] = (startsAt, minutes = 30, title = "Untitled meeting") => {
        const meeting: Meeting = {
          id: newId(),
          title,
          startsAt: startsAt.toISOString(),
          endsAt: new Date(startsAt.getTime() + minutes * 60_000).toISOString(),
          link: null,
          prep: null,
          notes: null,
          actions: [],
        };
        set({ meetings: [...get().meetings, meeting].sort(byStart) });
        return meeting;
      };

      return {
        ...sampleData(),

        /* ---------------- tasks ---------------- */

        createTask,

        updateTask: (id, patch) => {
          const current = get().tasks.find((t) => t.id === id);
          if (!current) return;
          const { done, ...rest } = patch;

          // Moving into Today, or re-opening a Today task, respects the cap.
          const willBeOpenAnchor =
            (rest.area ?? current.area) === "today" &&
            (done === false || (done === undefined && rest.status !== "done" && !current.doneAt));
          const isOpenAnchor = current.area === "today" && !current.doneAt;
          if (willBeOpenAnchor && !isOpenAnchor && openAnchors(get().tasks).length >= ANCHOR_CAP) {
            toast(capReached);
            return;
          }

          mapTask(id, (t) => {
            const next: Task = { ...t, ...rest };
            // Keep `done` and the Dev status in step with each other.
            if (done === true || rest.status === "done") {
              next.doneAt = t.doneAt ?? now();
              next.status = "done";
            } else if (done === false || rest.status) {
              next.doneAt = null;
              if (!rest.status && t.status === "done") next.status = "active";
            }
            if (rest.area && rest.area !== t.area) next.sortOrder = Date.now();
            return next;
          });
        },

        deleteTask: (id) =>
          set({
            tasks: get().tasks.filter((t) => t.id !== id),
            meetings: get().meetings.map((m) =>
              m.actions.some((a) => a.taskId === id)
                ? { ...m, actions: m.actions.map((a) => (a.taskId === id ? { ...a, taskId: null, taskArea: null } : a)) }
                : m,
            ),
          }),

        addStep: (taskId, text) =>
          mapTask(taskId, (t) => ({
            ...t,
            steps: [...t.steps, { id: newId(), taskId, text: text.trim().slice(0, 300), done: false, sortOrder: Date.now() }],
          })),

        updateStep: (taskId, stepId, patch) =>
          mapTask(taskId, (t) => ({ ...t, steps: t.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)) })),

        deleteStep: (taskId, stepId) => mapTask(taskId, (t) => ({ ...t, steps: t.steps.filter((s) => s.id !== stepId) })),

        triage: (id, target) => {
          const task = get().tasks.find((t) => t.id === id);
          if (!task) return;
          if (target === "meetings") {
            // A captured meeting becomes a 30-minute slot at the next full hour, ready to adjust.
            const start = new Date();
            start.setHours(start.getHours() + 1, 0, 0, 0);
            createMeeting(start, 30, task.title);
            set({ tasks: get().tasks.filter((t) => t.id !== id) });
            toast("Added to Meetings at " + start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }));
            return;
          }
          get().updateTask(id, target === "dev" ? { area: "dev", status: "backlog" } : { area: target });
        },

        /* ---------------- meetings ---------------- */

        createMeeting,

        updateMeeting: (id, patch) => {
          const { startsAt, endsAt, ...rest } = patch;
          mapMeeting(id, (m) => {
            const start = startsAt ?? new Date(m.startsAt).getTime();
            const end = endsAt ?? new Date(m.endsAt).getTime();
            if (end <= start) return m;
            return { ...m, ...rest, startsAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString() };
          });
        },

        deleteMeeting: (id) => set({ meetings: get().meetings.filter((m) => m.id !== id) }),

        addAction: (meetingId, text) =>
          mapMeeting(meetingId, (m) => ({
            ...m,
            actions: [...m.actions, { id: newId(), meetingId, text: text.trim().slice(0, 300), taskId: null, taskArea: null, sortOrder: Date.now() }],
          })),

        deleteAction: (meetingId, actionId) =>
          mapMeeting(meetingId, (m) => ({ ...m, actions: m.actions.filter((a) => a.id !== actionId) })),

        convertAction: (meetingId, actionId, area) => {
          const meeting = get().meetings.find((m) => m.id === meetingId);
          const item = meeting?.actions.find((a) => a.id === actionId);
          if (!meeting || !item || item.taskId) return;
          const task = createTask({ title: item.text, area, status: "backlog", label: area === "life" ? "from meeting" : null });
          if (!task) return;
          set({ tasks: get().tasks.map((t) => (t.id === task.id ? { ...t, notes: `From “${meeting.title}”` } : t)) });
          mapMeeting(meetingId, (m) => ({
            ...m,
            actions: m.actions.map((a) => (a.id === actionId ? { ...a, taskId: task.id, taskArea: area } : a)),
          }));
          toast(area === "dev" ? "Sent to Dev backlog" : "Sent to Life");
        },

        /* ---------------- routines ---------------- */

        toggleRoutine: (id, done) =>
          set({ routines: get().routines.map((r) => (r.id === id ? { ...r, lastDoneDay: done ? localDay() : null } : r)) }),

        createRoutine: (title, hint = null) =>
          set({
            routines: [...get().routines, { id: newId(), title: title.trim().slice(0, 120), hint, sortOrder: Date.now(), lastDoneDay: null }],
          }),

        deleteRoutine: (id) => set({ routines: get().routines.filter((r) => r.id !== id) }),

        /* ---------------- notes ---------------- */

        createNote: (title) => {
          const note: Note = { id: newId(), title, body: "", createdAt: now(), updatedAt: now() };
          set({ notes: [note, ...get().notes] });
          return note;
        },

        updateNote: (id, patch) =>
          set({
            notes: get()
              .notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: now() } : n))
              .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
          }),

        deleteNote: (id) => set({ notes: get().notes.filter((n) => n.id !== id) }),
      };
    },
    {
      name: DATA_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      // Only the data is saved; the functions are rebuilt on load.
      partialize: (s): DataSnapshot => ({ tasks: s.tasks, meetings: s.meetings, routines: s.routines, notes: s.notes }),
    },
  ),
);

/* Keep several open tabs in step: another tab's save reloads this one's data. */
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === DATA_STORAGE_KEY) useData.persist.rehydrate();
  });
}
