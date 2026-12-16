import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, ArrowUUpLeft, Footprints, Timer, ArrowSquareOut } from "@phosphor-icons/react";
import { anchorsDoneToday, openAnchors, useData } from "../../data/store";
import { useFocus, useFocusMode } from "../../data/focus";
import { useNav, useOverlays } from "../../data/ui";
import { ANCHOR_CAP, type Meeting, type Task } from "../../data/types";
import { Checkbox } from "../../components/Checkbox";
import { AddInput, AutoInput } from "../../components/AutoText";
import { Dimmable } from "../../components/Dimmable";
import { fadeUp, FOCUS_DIM_OPACITY, gentleEase, listItem } from "../../lib/motion";
import { fmtClock, fmtLongDate, fmtTime, fmtUntil, greeting, sameDay } from "../../lib/time";
import { useNow } from "../../lib/useNow";
import { FocusPicker, FocusPill } from "./FocusTimer";

export function Today() {
  const now = useNow(1000);
  return (
    <>
      <Dimmable variants={fadeUp} className="mb-8 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-5xl italic leading-tight">{greeting(now.getHours())}</h1>
          <p className="mt-2 font-display text-lg italic text-muted">{fmtLongDate(now)}</p>
        </div>
        <TimeAnchor now={now} />
      </Dimmable>

      <motion.div variants={fadeUp}>
        <Anchors />
      </motion.div>

      <Dimmable variants={fadeUp} className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <CaptureCard />
        <AgendaCard now={now} />
      </Dimmable>
    </>
  );
}

/* ------------------------------------------------------------------ */

function nextMeeting(meetings: Meeting[], now: Date) {
  const t = now.getTime();
  const current = meetings.find((m) => new Date(m.startsAt).getTime() <= t && new Date(m.endsAt).getTime() > t);
  const upcoming = meetings.find((m) => new Date(m.startsAt).getTime() > t);
  return { current, upcoming };
}

function TimeAnchor({ now }: { now: Date }) {
  const meetings = useData((s) => s.meetings);
  const { current, upcoming } = nextMeeting(meetings, now);

  let line: React.ReactNode = <span className="text-muted">No meetings ahead. The day is yours.</span>;
  if (current) {
    line = (
      <>
        <span className="text-accent">Now</span> · {current.title}{" "}
        <span className="text-muted">· ends in {fmtUntil(new Date(current.endsAt).getTime() - now.getTime())}</span>
      </>
    );
  } else if (upcoming) {
    const start = new Date(upcoming.startsAt);
    const soon = start.getTime() - now.getTime() <= 15 * 60_000;
    line = (
      <>
        <span className={soon ? "text-accent" : "text-muted"}>
          {sameDay(start, now) ? `In ${fmtUntil(start.getTime() - now.getTime())}` : start.toLocaleDateString(undefined, { weekday: "short" }) + " " + fmtTime(start)}
        </span>{" "}
        · {upcoming.title}
      </>
    );
  }

  return (
    <div className="text-right max-sm:text-left">
      <time className="tabular block text-3xl text-ink" dateTime={now.toISOString()}>
        {fmtClock(now)}
      </time>
      <p className="mt-1 text-sm">{line}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Anchors() {
  const tasks = useData((s) => s.tasks);
  const createTask = useData((s) => s.createTask);
  const open = useMemo(() => openAnchors(tasks), [tasks]);
  const doneToday = useMemo(() => anchorsDoneToday(tasks), [tasks]);
  const focusing = useFocusMode();

  return (
    <section className="card card-focus" aria-labelledby="anchors-title">
      <div className="mb-5 flex items-baseline justify-between">
        <h2 id="anchors-title" className="text-2xl italic">
          Today’s anchors
        </h2>
        <span className="tabular text-xs text-muted">
          {open.length} of {ANCHOR_CAP}
        </span>
      </div>

      <ul className="flex flex-col">
        <AnimatePresence initial={false}>
          {open.map((t) => (
            <motion.li key={t.id} layout {...listItem} className="border-b border-hairline last:border-b-0">
              <AnchorRow task={t} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <motion.div layout animate={{ opacity: focusing ? FOCUS_DIM_OPACITY : 1 }} transition={{ duration: 0.6, ease: gentleEase }}>
        {open.length < ANCHOR_CAP ? (
          <div className={open.length ? "mt-4" : ""}>
            <AddInput
              className="field field-pill"
              placeholder={open.length === 0 ? "What are the one to three things that matter today?" : "Add an anchor"}
              onAdd={(title) => createTask({ title, area: "today" })}
            />
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted">Three anchors set. Finish or release one to add another.</p>
        )}

        {doneToday.length > 0 && (
          <p className="mt-5 text-sm text-muted">
            <span className="font-display italic">Done today</span>
            <span aria-hidden> — </span>
            {doneToday.map((t, i) => (
              <span key={t.id}>
                {i > 0 && <span aria-hidden> · </span>}
                <button
                  type="button"
                  className="line-through decoration-hairline hover:text-ink"
                  title="Mark as not done"
                  onClick={() => useData.getState().updateTask(t.id, { done: false })}
                >
                  {t.title}
                </button>
              </span>
            ))}
          </p>
        )}
      </motion.div>
    </section>
  );
}

function AnchorRow({ task }: { task: Task }) {
  const updateTask = useData((s) => s.updateTask);
  const focusTask = useFocus((s) => s.taskId);
  const focusStatus = useFocus((s) => s.status);
  const [picking, setPicking] = useState(false);

  const isFocused = focusTask === task.id && focusStatus !== "idle";
  const otherFocused = focusTask !== null && focusStatus !== "idle" && !isFocused;

  return (
    <motion.div
      animate={{ opacity: otherFocused && focusStatus !== "complete" ? FOCUS_DIM_OPACITY : 1 }}
      transition={{ duration: 0.6, ease: gentleEase }}
      className="py-3.5"
    >
      <div className="flex items-start gap-3.5">
        <div className="pt-1">
          <Checkbox checked={false} label={`Complete ${task.title}`} onChange={() => updateTask(task.id, { done: true })} />
        </div>
        <div className="min-w-0 flex-1">
          <AutoInput
            className="ghost-input text-[17px] text-ink"
            value={task.title}
            allowEmpty={false}
            onSave={(title) => updateTask(task.id, { title })}
            aria-label="Anchor title"
          />
          <div className="mt-1 flex items-center gap-1.5 text-sm text-muted">
            <Footprints size={14} weight="light" className="shrink-0" />
            <AutoInput
              className="ghost-input text-sm"
              value={task.firstStep}
              placeholder="First 2-minute step"
              onSave={(firstStep) => updateTask(task.id, { firstStep })}
              aria-label="First 2-minute step"
            />
          </div>
        </div>
        {!isFocused && (
          <div className="flex items-center gap-1 pt-0.5">
            <AnimatePresence mode="popLayout" initial={false}>
              {picking ? (
                <FocusPicker key="pick" taskId={task.id} onDone={() => setPicking(false)} />
              ) : (
                <motion.button
                  key="focus"
                  type="button"
                  className="icon-btn"
                  aria-label="Start a focus session"
                  title="Focus"
                  onClick={() => setPicking(true)}
                  disabled={otherFocused}
                >
                  <Timer size={17} weight="light" />
                </motion.button>
              )}
            </AnimatePresence>
            <button
              type="button"
              className="icon-btn"
              aria-label="Release back to Inbox"
              title="Release to Inbox"
              onClick={() => updateTask(task.id, { area: "inbox" })}
            >
              <ArrowUUpLeft size={16} weight="light" />
            </button>
          </div>
        )}
      </div>
      {isFocused && <FocusPill />}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */

function CaptureCard() {
  const createTask = useData((s) => s.createTask);
  const inboxCount = useData((s) => s.tasks.filter((t) => t.area === "inbox").length);
  const go = useNav((s) => s.go);
  return (
    <section className="card">
      <h2 className="mb-1 text-xl italic">Brain dump</h2>
      <p className="mb-4 text-sm text-muted">Anything at all. No fields, no sorting yet.</p>
      <AddInput
        className="field field-pill"
        placeholder="Drop it here and press Enter"
        onAdd={(title) => createTask({ title, area: "inbox" })}
        maxLength={500}
      />
      <button type="button" onClick={() => go("inbox")} className="mt-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <span className="tabular">{inboxCount}</span> waiting in Inbox <ArrowRight size={13} />
      </button>
    </section>
  );
}

function AgendaCard({ now }: { now: Date }) {
  const meetings = useData((s) => s.meetings);
  const openMeeting = useOverlays((s) => s.set);
  const go = useNav((s) => s.go);
  const today = meetings.filter((m) => sameDay(new Date(m.startsAt), now));
  const needleIndex = today.findIndex((m) => new Date(m.endsAt) > now);

  return (
    <section className="card">
      <div className="mb-4 flex items-baseline justify-between">
        <h2 className="text-xl italic">Today’s agenda</h2>
        <button type="button" className="text-sm text-muted hover:text-ink" onClick={() => go("meetings")}>
          Week <ArrowRight size={12} className="inline" />
        </button>
      </div>
      {today.length === 0 ? (
        <p className="text-sm text-muted">Nothing scheduled today.</p>
      ) : (
        <ul className="flex flex-col">
          {today.map((m, i) => {
            const past = new Date(m.endsAt) <= now;
            return (
              <li key={m.id}>
                {i === needleIndex && new Date(m.startsAt) > now && <Needle now={now} />}
                <div className={`flex items-center gap-3 rounded-[10px] py-2 ${past ? "opacity-50" : ""}`}>
                  <span className="tabular min-w-[124px] shrink-0 whitespace-nowrap text-xs text-muted">
                    {fmtTime(new Date(m.startsAt))}–{fmtTime(new Date(m.endsAt))}
                  </span>
                  <button
                    type="button"
                    className="min-w-0 flex-1 truncate text-left text-[15px] hover:text-accent"
                    onClick={() => {
                      go("meetings");
                      openMeeting({ meetingId: m.id });
                    }}
                  >
                    {m.title}
                  </button>
                  {m.link && !past && (
                    <a href={m.link} target="_blank" rel="noreferrer noopener" className="icon-btn" aria-label={`Join ${m.title}`}>
                      <ArrowSquareOut size={15} weight="light" />
                    </a>
                  )}
                </div>
              </li>
            );
          })}
          {needleIndex === -1 && <Needle now={now} />}
        </ul>
      )}
    </section>
  );
}

/** The live time needle: a thin champagne line marking "now" in the day. */
export function Needle({ now }: { now: Date }) {
  return (
    <div className="flex items-center gap-2 py-1" aria-label={`Now, ${fmtTime(now)}`}>
      <span className="tabular text-[11px] text-accent">{fmtTime(now)}</span>
      <span className="size-1.5 rounded-full bg-accent" />
      <span className="h-px flex-1 bg-[linear-gradient(90deg,var(--color-accent),transparent)]" />
    </div>
  );
}
