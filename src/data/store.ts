import { create } from "zustand";
import { api, ApiError } from "../lib/api";
import { localDay } from "../lib/time";
import { toast } from "./ui";
import type { Area, Meeting, MeetingPatch, Note, Routine, Task, TaskPatch } from "./types";

/*
 * One small client store for everything. Mutations are optimistic: the UI
 * moves first (so layout animations feel instant), then reconciles with
 * the server's answer, or rolls back with a quiet toast.
 */

type State = {
  loaded: boolean;
  tasks: Task[];
  meetings: Meeting[];
  routines: Routine[];
  routinesDay: string;
  notes: Note[];

  load: () => Promise<void>;
  refreshRoutinesIfNewDay: () => Promise<void>;

  createTask: (input: { title: string; area: Area; status?: Task["status"]; project?: string | null; label?: string | null }) => Promise<Task | null>;
  updateTask: (id: string, patch: TaskPatch) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  addStep: (taskId: string, text: string) => Promise<void>;
  updateStep: (taskId: string, stepId: string, patch: { text?: string; done?: boolean }) => Promise<void>;
  deleteStep: (taskId: string, stepId: string) => Promise<void>;
  triage: (id: string, target: Area | "meetings") => Promise<void>;

  createMeeting: (startsAt: Date, minutes?: number, title?: string) => Promise<Meeting | null>;
  updateMeeting: (id: string, patch: MeetingPatch) => Promise<void>;
  deleteMeeting: (id: string) => Promise<void>;
  addAction: (meetingId: string, text: string) => Promise<void>;
  deleteAction: (meetingId: string, actionId: string) => Promise<void>;
  convertAction: (meetingId: string, actionId: string, area: "dev" | "life") => Promise<void>;

  toggleRoutine: (id: string, done: boolean) => Promise<void>;
  createRoutine: (title: string, hint?: string | null) => Promise<void>;
  deleteRoutine: (id: string) => Promise<void>;

  createNote: (title: string) => Promise<Note | null>;
  updateNote: (id: string, patch: { title?: string; body?: string }) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
};

const fail = (err: unknown) => {
  if (err instanceof ApiError && err.status === 401) return; // the lock screen takes over
  toast(err instanceof Error ? err.message : "That did not save");
};

const replace = <T extends { id: string }>(list: T[], item: T) => list.map((x) => (x.id === item.id ? item : x));

export const useData = create<State>((set, get) => {
  /** Apply a local change now; run the request; roll back on failure. */
  async function optimistic(apply: (s: State) => Partial<State>, request: () => Promise<void>) {
    const before = get();
    set(apply(before));
    try {
      await request();
    } catch (err) {
      set({ tasks: before.tasks, meetings: before.meetings, routines: before.routines, notes: before.notes });
      fail(err);
    }
  }

  const patchLocalTask = (id: string, patch: TaskPatch) => (s: State) => ({
    tasks: s.tasks.map((t) => {
      if (t.id !== id) return t;
      const { done, ...rest } = patch;
      const next = { ...t, ...rest };
      if (done === true || rest.status === "done") Object.assign(next, { doneAt: t.doneAt ?? new Date().toISOString(), status: "done" });
      else if (done === false || rest.status) {
        next.doneAt = null;
        if (!rest.status && t.status === "done") next.status = "active";
      }
      return next;
    }),
  });

  return {
    loaded: false,
    tasks: [],
    meetings: [],
    routines: [],
    routinesDay: localDay(),
    notes: [],

    load: async () => {
      const day = localDay();
      const [tasks, meetings, routines, notes] = await Promise.all([
        api<Task[]>("/tasks"),
        api<Meeting[]>("/meetings"),
        api<Routine[]>(`/routines?day=${day}`),
        api<Note[]>("/notes"),
      ]);
      set({ tasks, meetings, routines, routinesDay: day, notes, loaded: true });
    },

    refreshRoutinesIfNewDay: async () => {
      const day = localDay();
      if (day === get().routinesDay) return;
      const routines = await api<Routine[]>(`/routines?day=${day}`).catch(() => null);
      if (routines) set({ routines, routinesDay: day });
    },

    /* ---------------- tasks ---------------- */

    createTask: async (input) => {
      try {
        const task = await api<Task>("/tasks", { method: "POST", body: input });
        set({ tasks: [...get().tasks, task] });
        return task;
      } catch (err) {
        fail(err);
        return null;
      }
    },

    updateTask: (id, patch) =>
      optimistic(patchLocalTask(id, patch), async () => {
        const task = await api<Task>(`/tasks/${id}`, { method: "PATCH", body: patch });
        set({ tasks: replace(get().tasks, task) });
      }),

    deleteTask: (id) =>
      optimistic(
        (s) => ({ tasks: s.tasks.filter((t) => t.id !== id) }),
        async () => void (await api(`/tasks/${id}`, { method: "DELETE" })),
      ),

    addStep: async (taskId, text) => {
      try {
        const task = await api<Task>(`/tasks/${taskId}/steps`, { method: "POST", body: { text } });
        set({ tasks: replace(get().tasks, task) });
      } catch (err) {
        fail(err);
      }
    },

    updateStep: (taskId, stepId, patch) =>
      optimistic(
        (s) => ({
          tasks: s.tasks.map((t) =>
            t.id === taskId ? { ...t, steps: t.steps.map((st) => (st.id === stepId ? { ...st, ...patch } : st)) } : t,
          ),
        }),
        async () => {
          const task = await api<Task>(`/tasks/${taskId}/steps/${stepId}`, { method: "PATCH", body: patch });
          set({ tasks: replace(get().tasks, task) });
        },
      ),

    deleteStep: (taskId, stepId) =>
      optimistic(
        (s) => ({
          tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, steps: t.steps.filter((st) => st.id !== stepId) } : t)),
        }),
        async () => void (await api(`/tasks/${taskId}/steps/${stepId}`, { method: "DELETE" })),
      ),

    triage: async (id, target) => {
      const task = get().tasks.find((t) => t.id === id);
      if (!task) return;
      if (target === "meetings") {
        // A captured meeting becomes a 30-minute slot at the next full hour, ready to adjust.
        const start = new Date();
        start.setHours(start.getHours() + 1, 0, 0, 0);
        const meeting = await get().createMeeting(start, 30, task.title);
        if (meeting) {
          await get().deleteTask(id);
          toast("Added to Meetings at " + start.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }));
        }
        return;
      }
      const patch: TaskPatch = { area: target };
      if (target === "dev") patch.status = "backlog";
      await get().updateTask(id, patch);
    },

    /* ---------------- meetings ---------------- */

    createMeeting: async (startsAt, minutes = 30, title = "Untitled meeting") => {
      try {
        const meeting = await api<Meeting>("/meetings", {
          method: "POST",
          body: { title, startsAt: startsAt.getTime(), endsAt: startsAt.getTime() + minutes * 60_000 },
        });
        set({ meetings: [...get().meetings, meeting].sort((a, b) => a.startsAt.localeCompare(b.startsAt)) });
        return meeting;
      } catch (err) {
        fail(err);
        return null;
      }
    },

    updateMeeting: (id, patch) =>
      optimistic(
        (s) => ({
          meetings: s.meetings
            .map((m) => {
              if (m.id !== id) return m;
              const { startsAt, endsAt, ...rest } = patch;
              return {
                ...m,
                ...rest,
                ...(startsAt ? { startsAt: new Date(startsAt).toISOString() } : {}),
                ...(endsAt ? { endsAt: new Date(endsAt).toISOString() } : {}),
              };
            })
            .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
        }),
        async () => {
          const meeting = await api<Meeting>(`/meetings/${id}`, { method: "PATCH", body: patch });
          set({ meetings: replace(get().meetings, meeting) });
        },
      ),

    deleteMeeting: (id) =>
      optimistic(
        (s) => ({ meetings: s.meetings.filter((m) => m.id !== id) }),
        async () => void (await api(`/meetings/${id}`, { method: "DELETE" })),
      ),

    addAction: async (meetingId, text) => {
      try {
        const meeting = await api<Meeting>(`/meetings/${meetingId}/actions`, { method: "POST", body: { text } });
        set({ meetings: replace(get().meetings, meeting) });
      } catch (err) {
        fail(err);
      }
    },

    deleteAction: (meetingId, actionId) =>
      optimistic(
        (s) => ({
          meetings: s.meetings.map((m) =>
            m.id === meetingId ? { ...m, actions: m.actions.filter((a) => a.id !== actionId) } : m,
          ),
        }),
        async () => void (await api(`/meetings/${meetingId}/actions/${actionId}`, { method: "DELETE" })),
      ),

    convertAction: async (meetingId, actionId, area) => {
      try {
        const res = await api<{ meeting: Meeting; task: Task | null }>(
          `/meetings/${meetingId}/actions/${actionId}/convert`,
          { method: "POST", body: { area } },
        );
        set({
          meetings: replace(get().meetings, res.meeting),
          tasks: res.task ? [...get().tasks, res.task] : get().tasks,
        });
        toast(area === "dev" ? "Sent to Dev backlog" : "Sent to Life");
      } catch (err) {
        fail(err);
      }
    },

    /* ---------------- routines ---------------- */

    toggleRoutine: (id, done) =>
      optimistic(
        (s) => ({ routines: s.routines.map((r) => (r.id === id ? { ...r, done } : r)) }),
        async () => void (await api(`/routines/${id}/check`, { method: "PUT", body: { day: get().routinesDay, done } })),
      ),

    createRoutine: async (title, hint = null) => {
      try {
        const routine = await api<Routine>("/routines", { method: "POST", body: { title, hint } });
        set({ routines: [...get().routines, routine] });
      } catch (err) {
        fail(err);
      }
    },

    deleteRoutine: (id) =>
      optimistic(
        (s) => ({ routines: s.routines.filter((r) => r.id !== id) }),
        async () => void (await api(`/routines/${id}`, { method: "DELETE" })),
      ),

    /* ---------------- notes ---------------- */

    createNote: async (title) => {
      try {
        const note = await api<Note>("/notes", { method: "POST", body: { title, body: "" } });
        set({ notes: [note, ...get().notes] });
        return note;
      } catch (err) {
        fail(err);
        return null;
      }
    },

    updateNote: (id, patch) =>
      optimistic(
        (s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch } : n)) }),
        async () => {
          const note = await api<Note>(`/notes/${id}`, { method: "PATCH", body: patch });
          set({ notes: replace(get().notes, note) });
        },
      ),

    deleteNote: (id) =>
      optimistic(
        (s) => ({ notes: s.notes.filter((n) => n.id !== id) }),
        async () => void (await api(`/notes/${id}`, { method: "DELETE" })),
      ),
  };
});

/* ---------------- selectors ---------------- */

export const openAnchors = (tasks: Task[]) => tasks.filter((t) => t.area === "today" && !t.doneAt);

export const anchorsDoneToday = (tasks: Task[]) => {
  const today = localDay();
  return tasks.filter((t) => t.area === "today" && t.doneAt && localDay(new Date(t.doneAt)) === today);
};
