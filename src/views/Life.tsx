import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CaretDown, NotePencil, Plus, Trash, X } from "@phosphor-icons/react";
import { isDoneToday, useData } from "../data/store";
import type { Note, Task } from "../data/types";
import { Checkbox } from "../components/Checkbox";
import { AddInput, AutoInput, AutoTextarea } from "../components/AutoText";
import { Segmented } from "../components/Segmented";
import { EmptyNote, ViewHeader } from "../components/ViewHeader";
import { fadeUp, gentleEase, listItem } from "../lib/motion";
import { fmtAgo, localDay } from "../lib/time";
import { useNow } from "../lib/useNow";

export function Life() {
  return (
    <>
      <ViewHeader title="Life" meta="Off the clock. Errands, admin, and the small routines that hold a day together." />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.15fr]">
        <motion.div variants={fadeUp}>
          <Routines />
        </motion.div>
        <motion.div variants={fadeUp} className="flex flex-col gap-6">
          <Errands />
          <Notes />
        </motion.div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */

function Routines() {
  const routines = useData((s) => s.routines);
  const { toggleRoutine, createRoutine, deleteRoutine } = useData.getState();
  const [editing, setEditing] = useState(false);
  useNow(60_000); // re-render after midnight so the checklist resets on its own
  const done = routines.filter(isDoneToday).length;

  return (
    <section className="card">
      <div className="mb-1 flex items-baseline justify-between">
        <h2 className="text-xl italic">Soft routines</h2>
        <button type="button" className="text-xs text-muted hover:text-ink" onClick={() => setEditing((e) => !e)}>
          {editing ? "Done editing" : "Edit"}
        </button>
      </div>
      <p className="mb-4 text-sm text-muted">
        <span className="tabular">{done}</span> of <span className="tabular">{routines.length}</span> today
        <span aria-hidden> · </span>resets each morning, no streaks to keep
      </p>

      <ul>
        <AnimatePresence initial={false}>
          {routines.map((r) => (
            <motion.li key={r.id} layout {...listItem} className="flex items-center gap-3.5 py-2.5">
              <Checkbox checked={isDoneToday(r)} label={r.title} onChange={(v) => toggleRoutine(r.id, v)} />
              <div className={`min-w-0 flex-1 transition-opacity duration-300 ${isDoneToday(r) ? "opacity-55" : ""}`}>
                <span className="block text-[15px]">{r.title}</span>
                {r.hint && <span className="block text-xs text-muted">{r.hint}</span>}
              </div>
              {editing && (
                <button type="button" className="icon-btn" aria-label={`Remove ${r.title}`} onClick={() => deleteRoutine(r.id)}>
                  <X size={14} weight="light" />
                </button>
              )}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {routines.length === 0 && !editing && <EmptyNote>No routines yet. Add one gentle habit.</EmptyNote>}

      <AnimatePresence initial={false}>
        {(editing || routines.length === 0) && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: gentleEase }}
            className="overflow-hidden"
          >
            <div className="pt-3">
              <AddInput className="field field-pill" placeholder="New routine, e.g. Stretch for two minutes" onAdd={(t) => createRoutine(t)} maxLength={120} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const LIFE_LABELS = ["errand", "admin"] as const;

function Errands() {
  const tasks = useData((s) => s.tasks);
  const { createTask, updateTask, deleteTask } = useData.getState();
  const [label, setLabel] = useState<(typeof LIFE_LABELS)[number]>("errand");
  const today = localDay();

  // Open items, plus anything finished today (it fades away tomorrow).
  const items = useMemo(
    () =>
      tasks
        .filter((t) => t.area === "life" && (!t.doneAt || localDay(new Date(t.doneAt)) === today))
        .sort((a, b) => Number(Boolean(a.doneAt)) - Number(Boolean(b.doneAt)) || a.sortOrder - b.sortOrder),
    [tasks, today],
  );

  return (
    <section className="card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl italic">Errands & admin</h2>
        <Segmented
          label="Type"
          layoutId="life-label"
          size="sm"
          value={label}
          onChange={setLabel}
          options={LIFE_LABELS.map((l) => ({ value: l, label: l[0].toUpperCase() + l.slice(1) }))}
        />
      </div>
      <AddInput
        className="field field-pill"
        placeholder={label === "errand" ? "Pick up, drop off, buy…" : "Pay, book, renew, reply…"}
        onAdd={(title) => createTask({ title, area: "life", label })}
      />
      <ul className="mt-3">
        <AnimatePresence initial={false}>
          {items.map((t) => (
            <motion.li key={t.id} layout {...listItem} className="group flex items-center gap-3.5 py-2.5">
              <LifeRow task={t} onToggle={(v) => updateTask(t.id, { done: v })} onDelete={() => deleteTask(t.id)} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {items.length === 0 && <EmptyNote>Nothing to run around for.</EmptyNote>}
    </section>
  );
}

function LifeRow({ task, onToggle, onDelete }: { task: Task; onToggle: (v: boolean) => void; onDelete: () => void }) {
  const done = Boolean(task.doneAt);
  return (
    <>
      <Checkbox checked={done} label={task.title} onChange={onToggle} />
      <span className={`min-w-0 flex-1 text-[15px] transition-opacity duration-300 ${done ? "text-muted line-through decoration-hairline" : ""}`}>
        {task.title}
      </span>
      {task.label && <span className="pill pill-sm pill-warm">{task.label}</span>}
      <button type="button" className="icon-btn opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label={`Delete ${task.title}`} onClick={onDelete}>
        <Trash size={14} weight="light" />
      </button>
    </>
  );
}

/* ------------------------------------------------------------------ */

function Notes() {
  const notes = useData((s) => s.notes);
  const createNote = useData((s) => s.createNote);
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xl italic">Notes</h2>
        <button
          type="button"
          className="pill pill-sm"
          onClick={async () => {
            const note = await createNote("Untitled note");
            if (note) setOpenId(note.id);
          }}
        >
          <Plus size={13} /> New note
        </button>
      </div>
      {notes.length === 0 && <EmptyNote>Somewhere for the things worth keeping.</EmptyNote>}
      <ul className="flex flex-col">
        <AnimatePresence initial={false}>
          {notes.map((n) => (
            <motion.li key={n.id} layout {...listItem} className="border-b border-hairline last:border-b-0">
              <NoteRow note={n} open={openId === n.id} onToggle={() => setOpenId(openId === n.id ? null : n.id)} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}

function NoteRow({ note, open, onToggle }: { note: Note; open: boolean; onToggle: () => void }) {
  const { updateNote, deleteNote } = useData.getState();
  return (
    <div className="py-2">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 py-1.5 text-left">
        <NotePencil size={15} weight="light" className="shrink-0 text-muted" />
        <span className="min-w-0 flex-1 truncate text-[15px]">{note.title}</span>
        <span className="tabular text-[11px] text-muted">{fmtAgo(note.updatedAt)}</span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.3, ease: gentleEase }} className="text-muted">
          <CaretDown size={13} />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: gentleEase }}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-2 pt-2 pb-3 pl-7">
              <AutoInput className="field" value={note.title} allowEmpty={false} onSave={(title) => updateNote(note.id, { title })} aria-label="Note title" />
              <AutoTextarea value={note.body} onSave={(body) => updateNote(note.id, { body })} minRows={4} placeholder="Write freely…" aria-label="Note" />
              <div className="flex justify-end">
                <button type="button" className="pill pill-sm pill-quiet" onClick={() => deleteNote(note.id)}>
                  <Trash size={13} weight="light" /> Delete note
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
