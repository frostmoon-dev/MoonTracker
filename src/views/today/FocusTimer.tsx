import { useEffect } from "react";
import { motion } from "motion/react";
import { Check, Pause, Play, Stop, Timer } from "@phosphor-icons/react";
import { FOCUS_LENGTHS, useFocus } from "../../data/focus";
import { useData } from "../../data/store";
import { fmtCountdown } from "../../lib/time";
import { useNow } from "../../lib/useNow";
import { gentleEase, silkySpring } from "../../lib/motion";

function useRemaining() {
  const { status, endsAt, remaining, minutes } = useFocus();
  const now = useNow(status === "running" ? 250 : 60_000);
  if (status === "running" && endsAt) return Math.max(0, endsAt - now.getTime());
  if (status === "paused" && remaining !== null) return remaining;
  if (status === "complete") return 0;
  return minutes * 60_000;
}

/** Choose 25 / 45 / 60 for an anchor. */
export function FocusPicker({ taskId, onDone }: { taskId: string; onDone?: () => void }) {
  const start = useFocus((s) => s.start);
  return (
    <motion.div
      initial={{ opacity: 0, x: 6 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 6, transition: { duration: 0.15 } }}
      transition={silkySpring}
      className="flex items-center gap-1"
    >
      {FOCUS_LENGTHS.map((m) => (
        <button
          key={m}
          type="button"
          className="pill pill-sm pill-accent tabular"
          onClick={() => {
            start(taskId, m);
            onDone?.();
          }}
        >
          {m}
        </button>
      ))}
    </motion.div>
  );
}

/** Quiet pill timer shown on the anchor being focused on. */
export function FocusPill() {
  const { status, minutes, pause, resume, stop, complete, taskId } = useFocus();
  const updateTask = useData((s) => s.updateTask);
  const left = useRemaining();

  useEffect(() => {
    if (status === "running" && left <= 0) complete();
  }, [status, left, complete]);

  const progress = 1 - left / (minutes * 60_000);

  if (status === "complete") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        className="mt-3 flex flex-wrap items-center gap-2 rounded-full border border-hairline-accent bg-accent-soft py-1.5 pr-1.5 pl-4 text-sm"
      >
        <span className="font-display italic text-accent">Session complete.</span>
        <span className="flex-1" />
        <button
          type="button"
          className="pill pill-sm"
          onClick={() => {
            if (taskId) updateTask(taskId, { done: true });
            stop();
          }}
        >
          <Check size={13} /> Mark done
        </button>
        <button type="button" className="pill pill-sm pill-quiet" onClick={stop}>
          Close
        </button>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative mt-3 flex items-center gap-3 overflow-hidden rounded-full border border-hairline-accent bg-accent-soft py-1 pr-1 pl-4"
    >
      <Timer size={15} weight="light" className="text-accent" />
      <span className="tabular text-[15px] text-accent" aria-live="off">
        {fmtCountdown(left)}
      </span>
      <span className="text-xs text-muted">{status === "paused" ? "paused" : `of ${minutes} min`}</span>
      <span className="flex-1" />
      <button
        type="button"
        className="icon-btn"
        onClick={status === "paused" ? resume : pause}
        aria-label={status === "paused" ? "Resume" : "Pause"}
      >
        {status === "paused" ? <Play size={15} weight="light" /> : <Pause size={15} weight="light" />}
      </button>
      <button type="button" className="icon-btn" onClick={stop} aria-label="Stop focus">
        <Stop size={15} weight="light" />
      </button>
      <motion.span
        aria-hidden
        className="absolute bottom-0 left-0 h-px bg-accent"
        animate={{ width: `${Math.min(100, progress * 100)}%` }}
        transition={{ duration: 0.4, ease: gentleEase }}
      />
    </motion.div>
  );
}

/** Mirrors the countdown in the tab title, a gentle cue against time blindness. */
export function FocusTitle() {
  const status = useFocus((s) => s.status);
  const taskId = useFocus((s) => s.taskId);
  const task = useData((s) => s.tasks.find((t) => t.id === taskId));
  const stop = useFocus((s) => s.stop);
  const loaded = useData((s) => s.loaded);
  const left = useRemaining();

  // A focus session for a task that no longer exists quietly ends.
  useEffect(() => {
    if (loaded && taskId && !task) stop();
  }, [loaded, taskId, task, stop]);

  useEffect(() => {
    if (status === "running" && task) document.title = `${fmtCountdown(left)} · ${task.title}`;
    else if (status === "complete") document.title = "Session complete · MoonTracker";
    else document.title = "MoonTracker";
  }, [status, left, task]);

  return null;
}

