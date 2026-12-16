import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CaretRight, Footprints, Kanban, ListBullets } from "@phosphor-icons/react";
import { useData } from "../../data/store";
import { STATUS_LABEL, type DevStatus, type Task } from "../../data/types";
import { Checkbox } from "../../components/Checkbox";
import { Segmented } from "../../components/Segmented";
import { EmptyNote, ViewHeader } from "../../components/ViewHeader";
import { fadeUp, gentleEase, listItem } from "../../lib/motion";
import { Board } from "./Board";
import { TaskDetail } from "./TaskDetail";

const NO_PROJECT = "No project";
type Mode = "list" | "board";

export function Dev() {
  const tasks = useData((s) => s.tasks);
  const createTask = useData((s) => s.createTask);
  const [mode, setMode] = useState<Mode>(() => (localStorage.getItem("moontracker:dev-mode") as Mode) ?? "list");
  const [project, setProject] = useState<string>("all");
  const [showDone, setShowDone] = useState(false);
  const [title, setTitle] = useState("");
  const [newProject, setNewProject] = useState("");

  const dev = useMemo(() => tasks.filter((t) => t.area === "dev"), [tasks]);
  const projects = useMemo(
    () => [...new Set(dev.map((t) => t.project).filter((p): p is string => Boolean(p)))].sort(),
    [dev],
  );
  const visible = useMemo(() => dev.filter((t) => project === "all" || (t.project ?? NO_PROJECT) === project), [dev, project]);
  const openCount = dev.filter((t) => !t.doneAt).length;

  const changeMode = (m: Mode) => {
    setMode(m);
    localStorage.setItem("moontracker:dev-mode", m);
  };

  async function add() {
    if (!title.trim()) return;
    await createTask({
      title: title.trim(),
      area: "dev",
      status: "backlog",
      project: newProject.trim() || (project !== "all" && project !== NO_PROJECT ? project : null),
    });
    setTitle("");
  }

  return (
    <>
      <ViewHeader
        title="Dev"
        meta={
          <>
            <span className="tabular">{openCount}</span> open across <span className="tabular">{projects.length}</span>{" "}
            {projects.length === 1 ? "project" : "projects"}
          </>
        }
        actions={
          <Segmented
            label="View"
            layoutId="dev-mode"
            value={mode}
            onChange={changeMode}
            options={[
              { value: "list", label: <><ListBullets size={14} weight="light" /> List</> },
              { value: "board", label: <><Kanban size={14} weight="light" /> Board</> },
            ]}
          />
        }
      />

      <motion.div variants={fadeUp} className="mb-5 flex flex-wrap items-center gap-2">
        <form
          className="flex min-w-0 flex-1 basis-80 items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <input className="field field-pill min-w-0 flex-1" placeholder="New task, then Enter" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={500} />
          <input
            className="field field-pill w-40 max-sm:hidden"
            placeholder={project !== "all" && project !== NO_PROJECT ? project : "project"}
            value={newProject}
            onChange={(e) => setNewProject(e.target.value)}
            list="dev-projects-new"
            aria-label="Project for the new task"
          />
          <datalist id="dev-projects-new">
            {projects.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </form>
      </motion.div>

      <motion.div variants={fadeUp} className="mb-6 flex flex-wrap items-center gap-2">
        <Segmented
          label="Project"
          layoutId="dev-project"
          size="sm"
          value={project}
          onChange={setProject}
          options={[{ value: "all", label: "All" }, ...projects.map((p) => ({ value: p, label: p })), ...(dev.some((t) => !t.project) ? [{ value: NO_PROJECT, label: NO_PROJECT }] : [])]}
        />
        {mode === "list" && (
          <button type="button" className="pill pill-sm pill-quiet ml-auto" onClick={() => setShowDone((v) => !v)}>
            {showDone ? "Hide done" : `Show done · ${visible.filter((t) => t.doneAt).length}`}
          </button>
        )}
      </motion.div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={mode}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4, transition: { duration: 0.15 } }}
          transition={{ duration: 0.35, ease: gentleEase }}
        >
          {mode === "list" ? (
            <ListView tasks={visible} projects={projects} showDone={showDone} />
          ) : (
            <Board tasks={visible} projects={projects} />
          )}
        </motion.div>
      </AnimatePresence>
    </>
  );
}

/* ------------------------------------------------------------------ */

function ListView({ tasks, projects, showDone }: { tasks: Task[]; projects: string[]; showDone: boolean }) {
  const groups = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const t of tasks) {
      if (t.doneAt && !showDone) continue;
      const key = t.project ?? NO_PROJECT;
      map.set(key, [...(map.get(key) ?? []), t]);
    }
    const order: Record<DevStatus, number> = { active: 0, blocked: 1, backlog: 2, done: 3 };
    return [...map.entries()]
      .sort(([a], [b]) => (a === NO_PROJECT ? 1 : b === NO_PROJECT ? -1 : a.localeCompare(b)))
      .map(([name, list]) => [name, list.sort((a, b) => order[a.status] - order[b.status] || a.sortOrder - b.sortOrder)] as const);
  }, [tasks, showDone]);

  if (groups.length === 0) return <div className="card"><EmptyNote>No open tasks here. Capture one above.</EmptyNote></div>;

  return (
    <div className="flex flex-col gap-6">
      {groups.map(([name, list]) => (
        <section key={name} className="card px-3 py-4 sm:px-4">
          <h2 className="mb-2 flex items-baseline gap-2 px-3 text-lg italic">
            {name} <span className="tabular text-xs not-italic text-muted">{list.length}</span>
          </h2>
          <ul>
            <AnimatePresence initial={false}>
              {list.map((t) => (
                <motion.li key={t.id} layout {...listItem}>
                  <TaskRow task={t} projects={projects} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </section>
      ))}
    </div>
  );
}

const STATUS_STYLE: Record<DevStatus, string> = {
  active: "pill-accent",
  blocked: "pill-warm",
  backlog: "",
  done: "pill-quiet",
};

function TaskRow({ task, projects }: { task: Task; projects: string[] }) {
  const [open, setOpen] = useState(false);
  const updateTask = useData((s) => s.updateTask);
  const done = Boolean(task.doneAt);
  const stepsDone = task.steps.filter((s) => s.done).length;

  return (
    <div className={`rounded-[12px] transition-colors ${open ? "bg-plush-hover" : "hover:bg-[color-mix(in_srgb,var(--color-surface)_36%,var(--color-canvas))]"}`}>
      <div className="flex items-start gap-3 px-3 py-3">
        <div className="pt-0.5">
          <Checkbox checked={done} label={`Complete ${task.title}`} onChange={(v) => updateTask(task.id, { done: v })} />
        </div>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="min-w-0 flex-1 text-left">
          <span className="flex items-baseline gap-2.5">
            <span className="tabular shrink-0 text-[11px] text-muted">DEV-{task.number}</span>
            <span className={`text-[15px] ${done ? "text-muted line-through decoration-hairline" : ""}`}>{task.title}</span>
          </span>
          {!open && task.firstStep && !done && (
            <span className="mt-1 flex items-center gap-1.5 text-[13px] text-muted">
              <Footprints size={13} weight="light" /> {task.firstStep}
            </span>
          )}
        </button>
        <div className="flex shrink-0 items-center gap-2 pt-0.5">
          {task.steps.length > 0 && (
            <span className="tabular text-[11px] text-muted">
              {stepsDone}/{task.steps.length}
            </span>
          )}
          <span className={`pill pill-sm ${STATUS_STYLE[task.status]}`}>{STATUS_LABEL[task.status]}</span>
          <motion.button
            type="button"
            className="icon-btn"
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? "Collapse" : "Expand"}
            animate={{ rotate: open ? 90 : 0 }}
            transition={{ duration: 0.3, ease: gentleEase }}
          >
            <CaretRight size={14} />
          </motion.button>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.4, ease: gentleEase }}
            className="overflow-hidden"
          >
            <div className="px-3 pt-1 pb-5 sm:pl-[46px]">
              <TaskDetail task={task} projects={projects} layoutKey="list" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
