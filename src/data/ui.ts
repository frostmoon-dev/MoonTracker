import { create } from "zustand";

/* ---------- Navigation (mirrored to the URL hash) ---------- */

export const VIEWS = ["today", "inbox", "dev", "meetings", "life"] as const;
export type View = (typeof VIEWS)[number];

const fromHash = (): View => {
  const h = window.location.hash.replace(/^#\/?/, "") as View;
  return VIEWS.includes(h) ? h : "today";
};

export const useNav = create<{ view: View; go: (v: View) => void }>((set) => ({
  view: fromHash(),
  go: (view) => {
    if (window.location.hash !== `#/${view}`) history.replaceState(null, "", `#/${view}`);
    set({ view });
  },
}));

window.addEventListener("hashchange", () => useNav.setState({ view: fromHash() }));

/* ---------- Session ---------- */

export const useSession = create<{ status: "checking" | "locked" | "unlocked" }>(() => ({ status: "checking" }));

/* ---------- Overlays ---------- */

type Overlays = { capture: boolean; appearance: boolean; meetingId: string | null };

export const useOverlays = create<Overlays & { set: (patch: Partial<Overlays>) => void }>((set) => ({
  capture: false,
  appearance: false,
  meetingId: null,
  set: (patch) => set(patch),
}));

/* ---------- Toasts ---------- */

type Toast = { id: number; text: string };
let seq = 0;

export const useToasts = create<{ toasts: Toast[]; push: (text: string) => void; dismiss: (id: number) => void }>(
  (set, get) => ({
    toasts: [],
    push: (text) => {
      const id = ++seq;
      set({ toasts: [...get().toasts.slice(-2), { id, text }] });
      setTimeout(() => get().dismiss(id), 2800);
    },
    dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  }),
);

export const toast = (text: string) => useToasts.getState().push(text);
