import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowSquareOut, CaretLeft, CaretRight, ListChecks, Plus } from "@phosphor-icons/react";
import { useData } from "../../data/store";
import { useOverlays } from "../../data/ui";
import type { Meeting } from "../../data/types";
import { Segmented } from "../../components/Segmented";
import { EmptyNote, ViewHeader } from "../../components/ViewHeader";
import { fadeUp, gentleEase, listItem } from "../../lib/motion";
import { addDays, fmtLongDate, fmtShortDay, fmtTime, sameDay, startOfDay, startOfWeek } from "../../lib/time";
import { useNow } from "../../lib/useNow";
import { Needle } from "../today/Today";
import { MeetingDrawer } from "./MeetingDrawer";

type Mode = "day" | "week";

export function Meetings() {
  const meetings = useData((s) => s.meetings);
  const createMeeting = useData((s) => s.createMeeting);
  const meetingId = useOverlays((s) => s.meetingId);
  const setOverlay = useOverlays((s) => s.set);
  const now = useNow(30_000);
  const [mode, setMode] = useState<Mode>("day");
  const [cursor, setCursor] = useState(() => startOfDay(new Date()));

  const step = (dir: number) => setCursor((c) => addDays(c, dir * (mode === "day" ? 1 : 7)));
  const open = (id: string) => setOverlay({ meetingId: id });

  async function newMeeting() {
    const start = new Date(cursor);
    const base = sameDay(cursor, now) ? now : new Date(cursor.getTime() + 9 * 3600_000);
    start.setHours(base.getHours() + (sameDay(cursor, now) ? 1 : 0), 0, 0, 0);
    const m = await createMeeting(start, 30);
    if (m) open(m.id);
  }

  const rangeLabel =
    mode === "day"
      ? fmtLongDate(cursor)
      : `${startOfWeek(cursor).toLocaleDateString(undefined, { month: "long", day: "numeric" })} – ${addDays(startOfWeek(cursor), 6).toLocaleDateString(undefined, { month: "long", day: "numeric" })}`;

  return (
    <>
      <ViewHeader
        title="Meetings"
        meta="Your schedule, with prep and notes kept beside each meeting."
        actions={
          <>
            <Segmented
              label="Range"
              layoutId="meetings-mode"
              value={mode}
              onChange={setMode}
              options={[
                { value: "day", label: "Day" },
                { value: "week", label: "Week" },
              ]}
            />
            <button type="button" className="pill pill-primary" onClick={newMeeting}>
              <Plus size={14} /> New meeting
            </button>
          </>
        }
      />

      <motion.div variants={fadeUp} className="mb-5 flex items-center gap-2">
        <button type="button" className="icon-btn" onClick={() => step(-1)} aria-label="Previous">
          <CaretLeft size={16} />
        </button>
        <button type="button" className="icon-btn" onClick={() => step(1)} aria-label="Next">
          <CaretRight size={16} />
        </button>
        <h2 className="font-display text-xl italic">{rangeLabel}</h2>
        {!sameDay(cursor, now) && (
          <button type="button" className="pill pill-sm ml-2" onClick={() => setCursor(startOfDay(new Date()))}>
            Today
          </button>
        )}
      </motion.div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${mode}-${cursor.getTime()}`}
          initial={{ opacity: 0, x: 8 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -8, transition: { duration: 0.15 } }}
          transition={{ duration: 0.35, ease: gentleEase }}
        >
          {mode === "day" ? (
            <DayList day={cursor} meetings={meetings} now={now} onOpen={open} />
          ) : (
            <Week start={startOfWeek(cursor)} meetings={meetings} now={now} onOpen={open} onPickDay={(d) => { setCursor(d); setMode("day"); }} />
          )}
        </motion.div>
      </AnimatePresence>

      <MeetingDrawer meetingId={meetingId} onClose={() => setOverlay({ meetingId: null })} />
    </>
  );
}

function DayList({ day, meetings, now, onOpen }: { day: Date; meetings: Meeting[]; now: Date; onOpen: (id: string) => void }) {
  const list = useMemo(() => meetings.filter((m) => sameDay(new Date(m.startsAt), day)), [meetings, day]);
  const isToday = sameDay(day, now);
  const needleAt = isToday ? list.findIndex((m) => new Date(m.startsAt) > now) : -2;

  if (list.length === 0) {
    return (
      <div className="card">
        <EmptyNote>{isToday ? "No meetings today." : "Nothing scheduled."}</EmptyNote>
      </div>
    );
  }

  return (
    <section className="card px-3 py-4 sm:px-4">
      <ul>
        <AnimatePresence initial={false}>
          {list.map((m, i) => (
            <motion.li key={m.id} layout {...listItem}>
              {i === needleAt && <div className="px-3"><Needle now={now} /></div>}
              <MeetingRow meeting={m} now={now} onOpen={() => onOpen(m.id)} />
            </motion.li>
          ))}
        </AnimatePresence>
        {isToday && needleAt === -1 && <li className="px-3"><Needle now={now} /></li>}
      </ul>
    </section>
  );
}

function MeetingRow({ meeting: m, now, onOpen }: { meeting: Meeting; now: Date; onOpen: () => void }) {
  const start = new Date(m.startsAt);
  const end = new Date(m.endsAt);
  const live = start <= now && end > now;
  const past = end <= now;
  const openActions = m.actions.filter((a) => !a.taskId).length;

  return (
    <div
      className={`group flex items-center gap-4 rounded-[12px] px-3 py-3.5 transition-colors hover:bg-plush-hover ${past ? "opacity-55" : ""} ${
        live ? "bg-accent-soft" : ""
      }`}
    >
      <span className="tabular min-w-[150px] shrink-0 whitespace-nowrap text-[13px] text-muted">
        {fmtTime(start)} – {fmtTime(end)}
      </span>
      {live && <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-label="Happening now" />}
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[15px]">{m.title}</span>
        {m.prep && <span className="block truncate text-[13px] text-muted">{m.prep.split("\n")[0]}</span>}
      </button>
      {openActions > 0 && (
        <span className="tabular flex items-center gap-1 text-[11px] text-muted" title="Open action items">
          <ListChecks size={13} weight="light" /> {openActions}
        </span>
      )}
      {m.link && !past && (
        <a href={m.link} target="_blank" rel="noreferrer noopener" className={`pill pill-sm ${live ? "pill-primary" : ""}`}>
          Join <ArrowSquareOut size={12} />
        </a>
      )}
    </div>
  );
}

function Week({
  start,
  meetings,
  now,
  onOpen,
  onPickDay,
}: {
  start: Date;
  meetings: Meeting[];
  now: Date;
  onOpen: (id: string) => void;
  onPickDay: (d: Date) => void;
}) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
      {days.map((d) => {
        const list = meetings.filter((m) => sameDay(new Date(m.startsAt), d));
        const today = sameDay(d, now);
        return (
          <section
            key={d.toISOString()}
            className={`flex min-h-40 flex-col rounded-[var(--radius-card)] border p-3 ${
              today ? "border-hairline-accent bg-plush" : "border-hairline bg-[color-mix(in_srgb,var(--color-surface)_14%,var(--color-canvas))]"
            }`}
          >
            <button type="button" onClick={() => onPickDay(d)} className={`mb-2 px-1 text-left font-display italic ${today ? "text-accent" : "text-ink"}`}>
              {fmtShortDay(d)}
            </button>
            <ul className="flex flex-col gap-1.5">
              {list.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(m.id)}
                    className={`w-full rounded-[10px] border border-hairline px-2.5 py-2 text-left transition-colors hover:border-hairline-accent ${
                      new Date(m.endsAt) <= now ? "opacity-55" : ""
                    }`}
                  >
                    <span className="tabular block text-[11px] text-muted">{fmtTime(new Date(m.startsAt))}</span>
                    <span className="block text-[13px] leading-snug">{m.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
