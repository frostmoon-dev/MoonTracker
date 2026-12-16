import { useMemo } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarBlank, Code, Plant, SunHorizon, Trash } from "@phosphor-icons/react";
import { openAnchors, useData } from "../data/store";
import { ANCHOR_CAP } from "../data/types";
import { AddInput, AutoInput } from "../components/AutoText";
import { EmptyNote, ViewHeader } from "../components/ViewHeader";
import { fadeUp, listItem } from "../lib/motion";
import { fmtAgo } from "../lib/time";
import { useNow } from "../lib/useNow";

export function Inbox() {
  const tasks = useData((s) => s.tasks);
  const { createTask, triage, deleteTask, updateTask } = useData.getState();
  const items = useMemo(
    () => tasks.filter((t) => t.area === "inbox").sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [tasks],
  );
  const todayFull = openAnchors(tasks).length >= ANCHOR_CAP;
  const now = useNow(60_000);

  return (
    <>
      <ViewHeader
        title="Inbox"
        meta={
          <>
            <span className="tabular">{items.length}</span> unsorted <span aria-hidden>·</span> one tap sends each where it belongs
          </>
        }
      />

      <motion.div variants={fadeUp} className="mb-6">
        <AddInput
          className="field field-pill"
          placeholder="Capture a thought, bug or reminder"
          onAdd={(title) => createTask({ title, area: "inbox" })}
          maxLength={500}
        />
      </motion.div>

      <motion.section variants={fadeUp} className="card p-2 sm:p-3">
        {items.length === 0 ? (
          <EmptyNote>Inbox is clear.</EmptyNote>
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {items.map((t) => (
                <motion.li
                  key={t.id}
                  layout
                  {...listItem}
                  className="group flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[12px] px-3 py-3 transition-colors hover:bg-plush-hover sm:px-4"
                >
                  <div className="min-w-0 flex-1 basis-64">
                    <AutoInput
                      className="ghost-input text-[15px]"
                      value={t.title}
                      allowEmpty={false}
                      onSave={(title) => updateTask(t.id, { title })}
                      aria-label="Edit thought"
                    />
                    <span className="tabular text-[11px] text-muted">{fmtAgo(t.createdAt, now.getTime())}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      className="pill pill-sm pill-accent"
                      disabled={todayFull}
                      title={todayFull ? "Today already holds three anchors" : "Make it a Today anchor"}
                      onClick={() => triage(t.id, "today")}
                    >
                      <SunHorizon size={13} weight="light" /> Today
                    </button>
                    <button type="button" className="pill pill-sm" onClick={() => triage(t.id, "dev")}>
                      <Code size={13} weight="light" /> Dev
                    </button>
                    <button type="button" className="pill pill-sm" onClick={() => triage(t.id, "meetings")}>
                      <CalendarBlank size={13} weight="light" /> Meetings
                    </button>
                    <button type="button" className="pill pill-sm pill-warm" onClick={() => triage(t.id, "life")}>
                      <Plant size={13} weight="light" /> Life
                    </button>
                    <button type="button" className="icon-btn opacity-60 group-hover:opacity-100" aria-label="Let it go" title="Let it go" onClick={() => deleteTask(t.id)}>
                      <Trash size={15} weight="light" />
                    </button>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </motion.section>
    </>
  );
}
