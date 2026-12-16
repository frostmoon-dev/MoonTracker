import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { newId } from "../lib/id";

/*
 * Maintenance task log: one row per task per day, in the shape of the
 * official monthly timesheet. Stored in this browser only, like the rest.
 */

export const WORKLOG_STORAGE_KEY = "moontracker:worklog";

export const CATEGORIES = [
  "①Inquiries(Helpdesk, not Helpdesk)",
  "②System modifications, master change work, work requests (※1)",
  "③Routine work(Daily, Monthly)",
  "④Specification confirmation, quotation requests, and various consultations from the main manager or users",
  "⑤Financial closing(including holiday support)",
  "⑥Regular meetings (morning and evening meetings, weekly meetings, etc.)",
  "⑦Other meetings (information sharing, review meetings, internal meetings, etc.)",
  "⑧Other(Other than the above)・・・Please provide the detail in the Task detail",
] as const;

/** Short label for menus: drops the circled number and the long tail. */
export const categoryShort = (i: number) => (CATEGORIES[i] ?? "").slice(1).split("・・・")[0];

export const SYSTEMS = ["6:D365", "94:海外WF"] as const;

export const REGION_CODES: Record<string, string> = {
  Central: "B234000",
  Asia: "B264800",
  China: "B264900",
  EU: "B265000",
  NA: "B265100",
};
export const REGIONS = Object.keys(REGION_CODES);

export type WorkProfile = {
  worker: string;
  system: string;
  requester: string;
  region: string;
  /** Target hours per working day. Weekends have none. */
  required: number;
};

export type WorkEntry = {
  id: string;
  /** Local YYYY-MM-DD. */
  date: string;
  cat: number;
  requester: string;
  dev: string;
  detail: string;
  result: string;
  /** A plain number of hours, in quarter steps. Never a string with a unit. */
  hours: number;
  region: string;
};

type State = {
  profile: WorkProfile;
  entries: WorkEntry[];
  setProfile: (patch: Partial<WorkProfile>) => void;
  saveEntry: (e: Omit<WorkEntry, "id"> & { id?: string }) => WorkEntry;
  deleteEntry: (id: string) => void;
  addEntries: (list: Omit<WorkEntry, "id">[]) => void;
  setHours: (updates: Record<string, number>) => void;
};

const byDate = (a: WorkEntry, b: WorkEntry) => a.date.localeCompare(b.date);

export const useWorkLog = create<State>()(
  persist(
    (set, get) => ({
      profile: { worker: "", system: SYSTEMS[0], requester: "LSAP", region: "NA", required: 8 },
      entries: [],
      setProfile: (patch) => set({ profile: { ...get().profile, ...patch } }),
      saveEntry: (input) => {
        const entry: WorkEntry = { ...input, id: input.id ?? newId() };
        const exists = get().entries.some((e) => e.id === entry.id);
        set({
          entries: (exists ? get().entries.map((e) => (e.id === entry.id ? entry : e)) : [...get().entries, entry]).sort(byDate),
        });
        return entry;
      },
      deleteEntry: (id) => set({ entries: get().entries.filter((e) => e.id !== id) }),
      addEntries: (list) => set({ entries: [...get().entries, ...list.map((e) => ({ ...e, id: newId() }))].sort(byDate) }),
      setHours: (updates) => set({ entries: get().entries.map((e) => (e.id in updates ? { ...e, hours: updates[e.id] } : e)) }),
    }),
    {
      name: WORKLOG_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ profile: s.profile, entries: s.entries }),
    },
  ),
);

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === WORKLOG_STORAGE_KEY) useWorkLog.persist.rehydrate();
  });
}

/* ---------------- helpers ---------------- */

export const round25 = (n: number) => Math.round(n * 4) / 4;

/** Shows hours as a bare number: 2, 2.5, 0.75. No "h", no padding. */
export const fmtH = (n: number) => String(Math.round(n * 100) / 100);

/** Accepts what people type: 1.5, 1,5, 1h, 1h30, 1:30, 90m, .5 */
export function parseHours(raw: string): number {
  const t = raw.trim().toLowerCase().replace(/\s+/g, "").replace(",", ".");
  if (!t) return NaN;
  let m = t.match(/^(\d+(?:\.\d+)?)(?:h(?:ou)?r?s?)?$/);
  if (m) return +m[1];
  m = t.match(/^(\d+)(?:h|:)(\d{1,2})m?(?:in)?$/);
  if (m) return +m[1] + +m[2] / 60;
  m = t.match(/^(\d+(?:\.\d+)?)m(?:in(?:s|utes)?)?$/);
  if (m) return +m[1] / 60;
  m = t.match(/^\.(\d+)$/);
  if (m) return +`0.${m[1]}`;
  return NaN;
}

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const dow = (iso: string) => DOW[new Date(`${iso}T00:00:00`).getDay()];
export const isWeekend = (iso: string) => [0, 6].includes(new Date(`${iso}T00:00:00`).getDay());
export const prettyDate = (iso: string) => iso.replace(/-/g, "/");
export const taskCode = (region: string) => REGION_CODES[region] ?? "";

export type DayStatus = { total: number; req: number; gap: number; cls: "ok" | "short" | "extra" | "empty" };

export function dayStatus(entries: WorkEntry[], iso: string, required: number): DayStatus {
  const total = round2(entries.filter((e) => e.date === iso).reduce((s, e) => s + e.hours, 0));
  const req = isWeekend(iso) ? 0 : required;
  const gap = round2(req - total);
  const cls = req === 0 ? (total ? "extra" : "empty") : gap > 0 ? "short" : gap < 0 ? "extra" : "ok";
  return { total, req, gap, cls };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Spreads a short day's missing hours across its tasks, in quarter hours. */
export function topUpDay(entries: WorkEntry[], iso: string, required: number): Record<string, number> | null {
  const rows = entries.filter((e) => e.date === iso);
  const s = dayStatus(entries, iso, required);
  if (!rows.length || s.gap <= 0) return null;
  const empty = rows.filter((r) => !r.hours);
  const targets = empty.length ? empty : rows;
  const each = round25(s.gap / targets.length);
  const out: Record<string, number> = {};
  targets.forEach((r) => (out[r.id] = round25(r.hours + each)));
  const after = rows.reduce((sum, r) => sum + (out[r.id] ?? r.hours), 0);
  const drift = round2(s.req - after);
  if (drift) {
    const smallest = targets.slice().sort((a, b) => (out[a.id] ?? a.hours) - (out[b.id] ?? b.hours))[0];
    out[smallest.id] = round25((out[smallest.id] ?? smallest.hours) + drift);
  }
  return out;
}
