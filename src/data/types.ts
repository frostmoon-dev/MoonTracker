/* Shapes as the API returns them (timestamps arrive as ISO strings). */

export type Area = "inbox" | "today" | "dev" | "life";
export type DevStatus = "backlog" | "active" | "blocked" | "done";
export const DEV_STATUSES: DevStatus[] = ["backlog", "active", "blocked", "done"];
export const STATUS_LABEL: Record<DevStatus, string> = {
  backlog: "Backlog",
  active: "Active",
  blocked: "Blocked",
  done: "Done",
};

export type MicroStep = { id: string; taskId: string; text: string; done: boolean; sortOrder: number };

export type Task = {
  id: string;
  number: number;
  title: string;
  area: Area;
  status: DevStatus;
  project: string | null;
  label: string | null;
  firstStep: string | null;
  leftOff: string | null;
  notes: string | null;
  doneAt: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  steps: MicroStep[];
};

export type TaskPatch = Partial<
  Pick<Task, "title" | "area" | "status" | "project" | "label" | "firstStep" | "leftOff" | "notes" | "sortOrder">
> & { done?: boolean };

export type ActionItem = {
  id: string;
  meetingId: string;
  text: string;
  taskId: string | null;
  taskArea: Area | null;
  sortOrder: number;
};

export type Meeting = {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  link: string | null;
  prep: string | null;
  notes: string | null;
  actions: ActionItem[];
};

export type MeetingPatch = Partial<Pick<Meeting, "title" | "link" | "prep" | "notes">> & {
  startsAt?: number;
  endsAt?: number;
};

export type Routine = { id: string; title: string; hint: string | null; sortOrder: number; done: boolean };

export type Note = { id: string; title: string; body: string; createdAt: string; updatedAt: string };

export const ANCHOR_CAP = 3;
