import { AnimatePresence, motion } from "motion/react";
import { BookmarkSimple, Footprints, SunHorizon, Trash, X } from "@phosphor-icons/react";
import { openAnchors, useData } from "../../data/store";
import { ANCHOR_CAP, DEV_STATUSES, STATUS_LABEL, type Task } from "../../data/types";
import { Checkbox } from "../../components/Checkbox";
import { AddInput, AutoInput, AutoTextarea } from "../../components/AutoText";
import { Segmented } from "../../components/Segmented";
import { listItem } from "../../lib/motion";

/** The full editor for a Dev task: first step, micro-steps, where I left off. */
export function TaskDetail({ task, projects, layoutKey }: { task: Task; projects: string[]; layoutKey: string }) {
  const { updateTask, deleteTask, addStep, updateStep, deleteStep } = useData.getState();
  const anchorsFull = useData((s) => openAnchors(s.tasks).length >= ANCHOR_CAP);

  return (
    <div className="flex flex-col gap-5">
      <Field icon={<Footprints size={15} weight="light" />} label="First 2-minute step">
        <AutoInput
          value={task.firstStep}
          onSave={(firstStep) => updateTask(task.id, { firstStep })}
          placeholder="The smallest possible way to begin"
          aria-label="First 2-minute step"
        />
      </Field>

      <Field label={`Micro-steps${task.steps.length ? ` · ${task.steps.filter((s) => s.done).length}/${task.steps.length}` : ""}`}>
        <ul className="flex flex-col">
          <AnimatePresence initial={false}>
            {task.steps.map((s) => (
              <motion.li key={s.id} layout {...listItem} className="group flex items-center gap-3 py-1.5">
                <Checkbox size={18} checked={s.done} label={s.text} onChange={(done) => updateStep(task.id, s.id, { done })} />
                <AutoInput
                  className={`ghost-input text-[14px] ${s.done ? "text-muted line-through decoration-hairline" : ""}`}
                  value={s.text}
                  allowEmpty={false}
                  onSave={(text) => updateStep(task.id, s.id, { text })}
                  aria-label="Micro-step"
                />
                <button type="button" className="icon-btn opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label="Remove step" onClick={() => deleteStep(task.id, s.id)}>
                  <X size={13} weight="light" />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        <AddInput className="field mt-1.5" placeholder="Add a micro-step" onAdd={(text) => addStep(task.id, text)} />
      </Field>

      <Field icon={<BookmarkSimple size={15} weight="light" />} label="Where I left off">
        <AutoTextarea
          value={task.leftOff}
          onSave={(leftOff) => updateTask(task.id, { leftOff })}
          minRows={2}
          placeholder="Notes for future you: what you were trying, what to check next"
          aria-label="Where I left off"
        />
      </Field>

      <div className="flex flex-wrap items-end gap-4">
        <Field label="Status">
          <Segmented
            label="Status"
            layoutId={`status-${layoutKey}-${task.id}`}
            size="sm"
            value={task.status}
            onChange={(status) => updateTask(task.id, { status })}
            options={DEV_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
          />
        </Field>
        <Field label="Project">
          <AutoInput
            className="field w-48 py-1.5"
            value={task.project}
            list="dev-projects"
            onSave={(project) => updateTask(task.id, { project })}
            placeholder="repo or project"
            aria-label="Project"
          />
          <datalist id="dev-projects">
            {projects.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </Field>
      </div>

      <div className="flex flex-wrap justify-between gap-2 pt-1">
        <button
          type="button"
          className="pill pill-sm pill-accent"
          disabled={anchorsFull || Boolean(task.doneAt)}
          title={anchorsFull ? "Today already holds three anchors" : "Make it one of today's anchors"}
          onClick={() => updateTask(task.id, { area: "today" })}
        >
          <SunHorizon size={13} weight="light" /> Make it a Today anchor
        </button>
        <button type="button" className="pill pill-sm pill-quiet" onClick={() => deleteTask(task.id)}>
          <Trash size={13} weight="light" /> Delete
        </button>
      </div>
    </div>
  );
}

function Field({ label, icon, children }: { label: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="eyebrow mb-2 flex items-center gap-1.5">
        {icon}
        {label}
      </div>
      {children}
    </div>
  );
}
