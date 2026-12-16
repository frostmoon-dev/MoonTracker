import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Footprints } from "@phosphor-icons/react";
import { useData } from "../../data/store";
import { DEV_STATUSES, STATUS_LABEL, type DevStatus, type Task } from "../../data/types";
import { Drawer } from "../../components/Drawer";
import { AutoInput } from "../../components/AutoText";
import { listItem } from "../../lib/motion";
import { TaskDetail } from "./TaskDetail";

/** Compact Kanban. Drag cards between columns, or open one to edit. */
export function Board({ tasks, projects }: { tasks: Task[]; projects: string[] }) {
  const updateTask = useData((s) => s.updateTask);
  const [openId, setOpenId] = useState<string | null>(null);
  const [over, setOver] = useState<DevStatus | null>(null);
  const openTask = tasks.find((t) => t.id === openId);

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {DEV_STATUSES.map((status) => {
          const col = tasks.filter((t) => t.status === status).sort((a, b) => a.sortOrder - b.sortOrder);
          return (
            <section
              key={status}
              aria-label={STATUS_LABEL[status]}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(status);
              }}
              onDragLeave={() => setOver((o) => (o === status ? null : o))}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                const id = e.dataTransfer.getData("text/task-id");
                const task = tasks.find((t) => t.id === id);
                if (task && task.status !== status) updateTask(id, { status, sortOrder: Date.now() });
              }}
              className={`flex min-h-48 flex-col rounded-[var(--radius-card)] border p-3 transition-colors duration-200 ${
                over === status ? "border-hairline-accent bg-plush-hover" : "border-hairline bg-[color-mix(in_srgb,var(--color-surface)_14%,var(--color-canvas))]"
              }`}
            >
              <h2 className="mb-3 flex items-baseline justify-between px-1.5 pt-1">
                <span className="font-display text-base italic">{STATUS_LABEL[status]}</span>
                <span className="tabular text-xs text-muted">{col.length}</span>
              </h2>
              <ul className="flex flex-col gap-2">
                <AnimatePresence initial={false}>
                  {col.map((t) => (
                    <motion.li key={t.id} layout {...listItem}>
                      <div
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/task-id", t.id);
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onClick={() => setOpenId(t.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setOpenId(t.id);
                          }
                        }}
                        tabIndex={0}
                        role="button"
                        className="cursor-grab rounded-[12px] border border-hairline bg-plush p-3.5 shadow-[var(--shadow-plush)] transition-colors hover:border-hairline-accent active:cursor-grabbing"
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="tabular text-[11px] text-muted">DEV-{t.number}</span>
                          {t.steps.length > 0 && (
                            <span className="tabular text-[11px] text-muted">
                              {t.steps.filter((s) => s.done).length}/{t.steps.length}
                            </span>
                          )}
                        </div>
                        <p className={`text-[14px] leading-snug ${t.doneAt ? "text-muted line-through decoration-hairline" : ""}`}>{t.title}</p>
                        {t.firstStep && !t.doneAt && (
                          <p className="mt-2 flex items-start gap-1.5 text-xs text-muted">
                            <Footprints size={12} weight="light" className="mt-0.5 shrink-0" /> {t.firstStep}
                          </p>
                        )}
                        {t.project && <span className="pill pill-sm mt-2.5 text-[11px] text-muted">{t.project}</span>}
                      </div>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          );
        })}
      </div>

      <Drawer
        open={Boolean(openTask)}
        onClose={() => setOpenId(null)}
        width={520}
        title={
          openTask && (
            <AutoInput
              className="ghost-input font-display text-2xl italic"
              value={openTask.title}
              allowEmpty={false}
              onSave={(title) => updateTask(openTask.id, { title })}
              aria-label="Task title"
            />
          )
        }
        subtitle={openTask && <span className="tabular">DEV-{openTask.number}</span>}
      >
        {openTask && <TaskDetail task={openTask} projects={projects} layoutKey="board" />}
      </Drawer>
    </>
  );
}
