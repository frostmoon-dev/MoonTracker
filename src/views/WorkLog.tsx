import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CaretDown, Copy, FileArrowDown, FileArrowUp, PencilSimple, Trash } from "@phosphor-icons/react";
import { ViewHeader, EmptyNote } from "../components/ViewHeader";
import { toast } from "../data/ui";
import { fadeUp, gentleEase, listItem } from "../lib/motion";
import { localDay } from "../lib/time";
import {
  CATEGORIES,
  REGIONS,
  SYSTEMS,
  categoryShort,
  dayStatus,
  dow,
  fmtH,
  parseHours,
  prettyDate,
  round25,
  topUpDay,
  useWorkLog,
  type WorkEntry,
} from "../worklog/store";
import { buildRows, exportWorkbook, importWorkbook, rowsAsTsv, shortDays } from "../worklog/excel";

const ALL = "all";

export function WorkLog() {
  const entries = useWorkLog((s) => s.entries);
  const profile = useWorkLog((s) => s.profile);
  const [month, setMonth] = useState<string>(() => localDay().slice(0, 7));
  const [editing, setEditing] = useState<WorkEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const fileIn = useRef<HTMLInputElement>(null);

  const months = useMemo(() => {
    const set = new Set(entries.map((e) => e.date.slice(0, 7)));
    set.add(localDay().slice(0, 7));
    return [...set].sort().reverse();
  }, [entries]);
  const visible = useMemo(() => (month === ALL ? entries : entries.filter((e) => e.date.startsWith(month))), [entries, month]);
  const total = visible.reduce((s, e) => s + e.hours, 0);
  const period = month === ALL ? "All logged dates" : month.replace("-", "/");

  const ready = (): boolean => {
    if (!visible.length) {
      toast("Nothing logged for this period yet.");
      return false;
    }
    if (!profile.worker.trim()) {
      toast("Add your full name in Timesheet settings first.");
      return false;
    }
    const short = shortDays(visible, profile.required);
    return !short.length || confirm(`These working days are below the ${profile.required} hour target:\n\n${short.join("\n")}\n\nContinue anyway?`);
  };

  const onExport = async () => {
    if (!ready()) return;
    setBusy(true);
    try {
      const r = await exportWorkbook(visible, profile, period);
      toast(`Excel saved: ${r.rows} rows, ${fmtH(r.total)} hours`);
    } catch (err) {
      console.error(err);
      toast("Could not build the Excel file.");
    } finally {
      setBusy(false);
    }
  };

  const onCopy = async () => {
    if (!ready()) return;
    const tsv = rowsAsTsv(buildRows(visible, profile));
    try {
      await navigator.clipboard.writeText(tsv);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = tsv;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    toast(`${visible.length} rows copied. Paste into column B.`);
  };

  const onImport = async (file: File) => {
    try {
      const rows = await importWorkbook(file, profile);
      useWorkLog.getState().addEntries(rows);
      toast(rows.length ? `${rows.length} rows imported` : "No task rows found in that file.");
    } catch (err) {
      console.error(err);
      toast("Could not read that file. Is it the maintenance .xlsx?");
    }
  };

  return (
    <>
      <ViewHeader
        title="Work log"
        meta={
          <>
            <span className="tabular">{visible.length}</span> tasks · <span className="tabular">{fmtH(total)}</span> hours · {period}
          </>
        }
        actions={
          <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto">
            <button type="button" className="pill pill-primary justify-center" onClick={onExport} disabled={busy}>
              <FileArrowDown size={16} weight="light" />
              {busy ? "Building…" : "Export"}
            </button>
            <button type="button" className="pill justify-center" onClick={onCopy}>
              <Copy size={16} weight="light" />
              Copy rows
            </button>
            <button type="button" className="pill justify-center" onClick={() => fileIn.current?.click()}>
              <FileArrowUp size={16} weight="light" />
              Import
            </button>
            <input
              ref={fileIn}
              type="file"
              accept=".xlsx,.xls"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onImport(f);
                e.target.value = "";
              }}
            />
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <motion.div variants={fadeUp} className="flex min-w-0 flex-col gap-6">
          <EntryForm key={editing?.id ?? "new"} editing={editing} onDone={() => setEditing(null)} />
          <Settings />
        </motion.div>
        <motion.div variants={fadeUp} className="min-w-0">
          <section className="card">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl italic">Logged tasks</h2>
              <label className="flex items-center gap-2 text-sm text-muted">
                Month
                <select className="field w-auto py-1.5 pr-8" value={month} onChange={(e) => setMonth(e.target.value)}>
                  {months.map((m) => (
                    <option key={m} value={m}>
                      {m.replace("-", "/")}
                    </option>
                  ))}
                  <option value={ALL}>All months</option>
                </select>
              </label>
            </div>
            <DayList entries={visible} required={profile.required} onEdit={setEditing} editingId={editing?.id} />
          </section>
        </motion.div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */

const QUICK = [0.5, 1, 2, 4];

function EntryForm({ editing, onDone }: { editing: WorkEntry | null; onDone: () => void }) {
  const profile = useWorkLog((s) => s.profile);
  const entries = useWorkLog((s) => s.entries);
  const [date, setDate] = useState(editing?.date ?? localDay());
  const [cat, setCat] = useState(editing?.cat ?? 0);
  const [requester, setRequester] = useState(editing?.requester ?? profile.requester);
  const [dev, setDev] = useState(editing?.dev ?? "");
  const [hours, setHours] = useState(editing ? String(editing.hours) : "");
  const [detail, setDetail] = useState(editing?.detail ?? "");
  const [result, setResult] = useState(editing?.result ?? "");
  const [tried, setTried] = useState(false);

  const requesters = useMemo(() => [...new Set([profile.requester, ...entries.map((e) => e.requester)].filter(Boolean))], [entries, profile.requester]);

  const others = entries.filter((e) => e.date === date && e.id !== editing?.id);
  const logged = others.reduce((s, e) => s + e.hours, 0);
  const status = dayStatus(others, date, profile.required);
  const rest = Math.max(0, status.gap);
  const parsed = round25(parseHours(hours));
  const hoursOk = parsed > 0;

  const save = () => {
    setTried(true);
    if (!date || !detail.trim() || !hoursOk) {
      toast(hours.trim() && !hoursOk ? "Work hours must be a number, like 1.5" : "Date, task detail and hours are required.");
      return;
    }
    useWorkLog.getState().saveEntry({
      id: editing?.id,
      date,
      cat,
      requester: requester.trim() || profile.requester,
      dev: dev.trim(),
      detail: detail.trim(),
      result: result.trim(),
      hours: parsed,
      region: editing?.region ?? profile.region,
    });
    const after = dayStatus(useWorkLog.getState().entries, date, profile.required);
    toast(
      after.req && after.gap > 0
        ? `Saved. ${prettyDate(date)} still needs ${fmtH(after.gap)}.`
        : `Saved. ${prettyDate(date)} is at ${fmtH(after.total)}.`,
    );
    if (editing) onDone();
    else {
      setDev("");
      setHours("");
      setDetail("");
      setResult("");
      setTried(false);
    }
  };

  const bad = (b: boolean) => (tried && b ? " border-[var(--color-accent)]" : "");

  return (
    <section className={`card${editing ? " card-focus" : ""}`}>
      <h2 className="mb-4 text-xl italic">{editing ? "Edit task" : "Add task"}</h2>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save();
          if (e.key === "Escape" && editing) onDone();
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <input type="date" className={`field${bad(!date)}`} value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="Work hours">
            <input
              className={`field tabular${bad(!hoursOk)}`}
              inputMode="decimal"
              placeholder="e.g. 1.5"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              aria-describedby="hours-hint"
            />
          </Field>
        </div>
        <div className="-mt-0.5 flex flex-wrap gap-2">
          {QUICK.map((h) => (
            <button key={h} type="button" className="pill pill-sm" onClick={() => setHours(String(h))}>
              {h}
            </button>
          ))}
          {rest > 0 && (
            <button type="button" className="pill pill-sm pill-accent" onClick={() => setHours(fmtH(rest))}>
              Rest of day ({fmtH(rest)})
            </button>
          )}
        </div>
        <p id="hours-hint" className="-mt-1.5 text-xs leading-relaxed text-muted">
          {status.req === 0
            ? `${dow(date)}: weekend, no target. Logged ${fmtH(logged)}.`
            : `${dow(date)}: ${fmtH(logged)} of ${fmtH(status.req)} logged${rest ? `, ${fmtH(rest)} to go` : ""}.`}{" "}
          Hours are saved as plain numbers.
        </p>

        <Field label="Category">
          <select className="field" value={cat} onChange={(e) => setCat(+e.target.value)}>
            {CATEGORIES.map((c, i) => (
              <option key={c} value={i}>
                {c[0]} {categoryShort(i)}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Requester">
            <input className="field" list="wl-requesters" value={requester} onChange={(e) => setRequester(e.target.value)} />
            <datalist id="wl-requesters">
              {requesters.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </Field>
          <Field label="DevOps no. (optional)">
            <input className="field tabular" inputMode="numeric" value={dev} onChange={(e) => setDev(e.target.value)} />
          </Field>
        </div>
        <Field label="Task detail">
          <textarea className={`field${bad(!detail.trim())}`} rows={2} value={detail} onChange={(e) => setDetail(e.target.value)} />
        </Field>
        <Field label="Research and task result">
          <textarea className="field" rows={2} value={result} onChange={(e) => setResult(e.target.value)} />
        </Field>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <button type="submit" className="pill pill-primary">
            {editing ? "Save changes" : "Add task"}
          </button>
          {editing && (
            <button type="button" className="pill pill-quiet" onClick={onDone}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-xs text-muted">{label}</span>
      {children}
    </label>
  );
}

/* ------------------------------------------------------------------ */

function Settings() {
  const profile = useWorkLog((s) => s.profile);
  const setProfile = useWorkLog((s) => s.setProfile);
  const [open, setOpen] = useState(!profile.worker);

  return (
    <section className="card">
      <button type="button" className="flex w-full items-center justify-between text-left" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <h2 className="text-xl italic">Timesheet settings</h2>
        <CaretDown size={16} weight="light" className={`text-muted transition-transform ${open ? "rotate-180" : ""}`} />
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
            <div className="flex flex-col gap-4 pt-4">
              <Field label="Worker full name (as on the official sheet)">
                <input className="field" value={profile.worker} onChange={(e) => setProfile({ worker: e.target.value })} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="System">
                  <select className="field" value={profile.system} onChange={(e) => setProfile({ system: e.target.value })}>
                    {SYSTEMS.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Region / area">
                  <select className="field" value={profile.region} onChange={(e) => setProfile({ region: e.target.value })}>
                    {REGIONS.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Default requester">
                  <input className="field" value={profile.requester} onChange={(e) => setProfile({ requester: e.target.value })} />
                </Field>
                <Field label="Target hours per day">
                  <input
                    className="field tabular"
                    type="number"
                    min={0}
                    max={24}
                    step={0.25}
                    inputMode="decimal"
                    value={profile.required}
                    onChange={(e) => setProfile({ required: Math.max(0, Number(e.target.value) || 0) })}
                  />
                </Field>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function DayList({
  entries,
  required,
  onEdit,
  editingId,
}: {
  entries: WorkEntry[];
  required: number;
  onEdit: (e: WorkEntry) => void;
  editingId?: string;
}) {
  const days = useMemo(() => [...new Set(entries.map((e) => e.date))].sort().reverse(), [entries]);
  const { deleteEntry, setHours } = useWorkLog.getState();

  if (!days.length) return <EmptyNote>No tasks logged for this month yet.</EmptyNote>;

  return (
    <div className="flex flex-col">
      {days.map((d) => {
        const s = dayStatus(entries, d, required);
        const rows = entries.filter((e) => e.date === d);
        return (
          <div key={d} className="border-t border-hairline py-4 first:border-t-0 first:pt-1 last:pb-0">
            <div className="mb-2 flex items-center gap-3">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-medium">{prettyDate(d)}</span>
              <span className="text-sm text-muted">{dow(d)}</span>
              <span className={`text-xs ${s.cls === "short" ? "text-accent" : "text-muted"}`}>
                {s.req === 0 ? "weekend" : s.gap > 0 ? `${fmtH(s.gap)} short` : s.gap < 0 ? `${fmtH(-s.gap)} above target` : "target met"}
              </span>
              {s.cls === "short" && (
                <button
                  type="button"
                  className="pill pill-sm pill-quiet"
                  onClick={() => {
                    const u = topUpDay(entries, d, required);
                    if (u) {
                      setHours(u);
                      toast(`${prettyDate(d)} topped up to ${fmtH(required)}. Check the hours.`);
                    }
                  }}
                >
                  Top up
                </button>
              )}
              </div>
              <span className="tabular mr-[72px] shrink-0 w-10 text-right font-medium">{fmtH(s.total)}</span>
            </div>
            <ul className="-mx-2 flex flex-col gap-0.5">
              <AnimatePresence initial={false}>
                {rows.map((e) => (
                  <motion.li
                    key={e.id}
                    layout
                    {...listItem}
                    className={`group flex items-start gap-2.5 rounded-xl px-2 py-2.5 ${e.id === editingId ? "bg-plush-hover" : ""}`}
                  >
                    <span className="w-5 shrink-0 pt-px text-center text-muted" title={CATEGORIES[e.cat]}>
                      {CATEGORIES[e.cat]?.[0]}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] leading-snug">{e.detail}</p>
                      {e.result && <p className="mt-0.5 text-sm text-muted">{e.result}</p>}
                      <p className="mt-1.5 text-xs text-muted">
                        {e.requester}
                        {e.dev && ` · #${e.dev}`}
                      </p>
                    </div>
                    <span className={`tabular w-10 shrink-0 pt-px text-right ${e.hours ? "" : "text-accent"}`}>{fmtH(e.hours)}</span>
                    <div className="-my-1 flex shrink-0 gap-0.5">
                      <button type="button" className="icon-btn" aria-label="Edit task" onClick={() => onEdit(e)}>
                        <PencilSimple size={14} weight="light" />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label="Delete task"
                        onClick={() => {
                          if (!confirm(`Delete “${e.detail}”?`)) return;
                          deleteEntry(e.id);
                          toast("Task deleted");
                        }}
                      >
                        <Trash size={14} weight="light" />
                      </button>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </div>
        );
      })}
    </div>
  );
}
