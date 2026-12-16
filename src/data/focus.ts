import { create } from "zustand";
import { persist } from "zustand/middleware";

/*
 * Focus timer for one Today anchor. Persisted, so a reload or a quick
 * detour never loses the session. Times are wall-clock based, so the
 * countdown stays honest even if the tab sleeps.
 */

export const FOCUS_LENGTHS = [25, 45, 60] as const;

type FocusState = {
  taskId: string | null;
  minutes: number;
  /** When running: the wall-clock end. */
  endsAt: number | null;
  /** When paused: ms left. */
  remaining: number | null;
  status: "idle" | "running" | "paused" | "complete";
  start: (taskId: string, minutes: number) => void;
  pause: () => void;
  resume: () => void;
  complete: () => void;
  stop: () => void;
};

export const useFocus = create<FocusState>()(
  persist(
    (set, get) => ({
      taskId: null,
      minutes: 25,
      endsAt: null,
      remaining: null,
      status: "idle",
      start: (taskId, minutes) =>
        set({ taskId, minutes, endsAt: Date.now() + minutes * 60_000, remaining: null, status: "running" }),
      pause: () => {
        const { endsAt } = get();
        if (endsAt) set({ status: "paused", remaining: Math.max(0, endsAt - Date.now()), endsAt: null });
      },
      resume: () => {
        const { remaining } = get();
        if (remaining !== null) set({ status: "running", endsAt: Date.now() + remaining, remaining: null });
      },
      complete: () => set({ status: "complete", endsAt: null, remaining: 0 }),
      stop: () => set({ taskId: null, endsAt: null, remaining: null, status: "idle" }),
    }),
    { name: "moontracker:focus" },
  ),
);

/** Focus Mode is on while a session is running or paused. */
export const useFocusMode = () => useFocus((s) => s.status === "running" || s.status === "paused");
