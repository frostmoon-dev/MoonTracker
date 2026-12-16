import { AnimatePresence, motion } from "motion/react";
import { ArrowSquareOut, Check, Code, Plant, Trash, X } from "@phosphor-icons/react";
import { useData } from "../../data/store";
import { Drawer } from "../../components/Drawer";
import { AddInput, AutoInput, AutoTextarea } from "../../components/AutoText";
import { listItem } from "../../lib/motion";
import { fromInputs, toDateInput, toTimeInput } from "../../lib/time";
import { toast } from "../../data/ui";

/** Split detail drawer: Prep / Agenda beside Notes, with action items below. */
export function MeetingDrawer({ meetingId, onClose }: { meetingId: string | null; onClose: () => void }) {
  const meeting = useData((s) => s.meetings.find((m) => m.id === meetingId));
  const { updateMeeting, deleteMeeting, addAction, deleteAction, convertAction } = useData.getState();

  const start = meeting ? new Date(meeting.startsAt) : null;
  const end = meeting ? new Date(meeting.endsAt) : null;

  function setTimes(date: string, startTime: string, endTime: string) {
    if (!meeting || !date || !startTime || !endTime) return;
    const s = fromInputs(date, startTime);
    let e = fromInputs(date, endTime);
    if (e <= s) e = new Date(s.getTime() + 30 * 60_000);
    updateMeeting(meeting.id, { startsAt: s.getTime(), endsAt: e.getTime() });
  }

  return (
    <Drawer
      open={Boolean(meeting)}
      onClose={onClose}
      width={880}
      title={
        meeting && (
          <AutoInput
            className="ghost-input font-display text-2xl italic"
            value={meeting.title}
            allowEmpty={false}
            onSave={(title) => updateMeeting(meeting.id, { title })}
            aria-label="Meeting title"
            autoFocus={meeting.title === "Untitled meeting"}
          />
        )
      }
      subtitle={
        meeting &&
        start &&
        end && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input
              type="date"
              className="field w-auto py-1.5 text-[13px]"
              value={toDateInput(start)}
              onChange={(e) => setTimes(e.target.value, toTimeInput(start), toTimeInput(end))}
              aria-label="Date"
            />
            <input
              type="time"
              className="field tabular w-auto py-1.5 text-[13px]"
              value={toTimeInput(start)}
              onChange={(e) => {
                // Keep the same length when the start moves.
                const len = end.getTime() - start.getTime();
                const s = fromInputs(toDateInput(start), e.target.value);
                const ne = new Date(s.getTime() + len);
                setTimes(toDateInput(start), e.target.value, toTimeInput(ne));
              }}
              aria-label="Start time"
            />
            <span className="text-muted">–</span>
            <input
              type="time"
              className="field tabular w-auto py-1.5 text-[13px]"
              value={toTimeInput(end)}
              onChange={(e) => setTimes(toDateInput(start), toTimeInput(start), e.target.value)}
              aria-label="End time"
            />
          </div>
        )
      }
      footer={
        meeting && (
          <div className="flex justify-between">
            <button
              type="button"
              className="pill pill-sm pill-quiet"
              onClick={() => {
                deleteMeeting(meeting.id);
                onClose();
                toast("Meeting removed");
              }}
            >
              <Trash size={13} weight="light" /> Delete meeting
            </button>
            <button type="button" className="pill pill-sm" onClick={onClose}>
              Done
            </button>
          </div>
        )
      }
    >
      {meeting && (
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-2">
            <AutoInput
              className="field flex-1"
              value={meeting.link}
              placeholder="Join link (https://…)"
              onSave={(link) => updateMeeting(meeting.id, { link: link || null })}
              aria-label="Join link"
              type="url"
            />
            {meeting.link && (
              <a href={meeting.link} target="_blank" rel="noreferrer noopener" className="pill pill-primary">
                Join <ArrowSquareOut size={13} />
              </a>
            )}
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <div className="eyebrow mb-2">Prep / Agenda</div>
              <AutoTextarea
                value={meeting.prep}
                onSave={(prep) => updateMeeting(meeting.id, { prep })}
                minRows={8}
                placeholder="What do you want out of this? Questions to ask, points to raise."
                aria-label="Prep and agenda"
              />
            </div>
            <div>
              <div className="eyebrow mb-2">Notes</div>
              <AutoTextarea
                value={meeting.notes}
                onSave={(notes) => updateMeeting(meeting.id, { notes })}
                minRows={8}
                placeholder="Decisions, names, things you will forget by tonight."
                aria-label="Notes"
              />
            </div>
          </div>

          <div>
            <div className="eyebrow mb-2">Action items</div>
            <ul className="flex flex-col">
              <AnimatePresence initial={false}>
                {meeting.actions.map((a) => (
                  <motion.li key={a.id} layout {...listItem} className="group flex flex-wrap items-center gap-2 border-b border-hairline py-2.5 last:border-b-0">
                    <span className={`min-w-0 flex-1 text-[14px] ${a.taskId ? "text-muted" : ""}`}>{a.text}</span>
                    {a.taskId ? (
                      <span className="flex items-center gap-1 text-xs text-muted">
                        <Check size={12} className="text-accent" /> Sent to {a.taskArea === "dev" ? "Dev" : "Life"}
                      </span>
                    ) : (
                      <>
                        <button type="button" className="pill pill-sm" onClick={() => convertAction(meeting.id, a.id, "dev")}>
                          <Code size={12} weight="light" /> Dev task
                        </button>
                        <button type="button" className="pill pill-sm pill-warm" onClick={() => convertAction(meeting.id, a.id, "life")}>
                          <Plant size={12} weight="light" /> Life task
                        </button>
                      </>
                    )}
                    <button type="button" className="icon-btn opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label="Remove action item" onClick={() => deleteAction(meeting.id, a.id)}>
                      <X size={13} weight="light" />
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            <AddInput className="field mt-2" placeholder="Add an action item" onAdd={(text) => addAction(meeting.id, text)} />
          </div>
        </div>
      )}
    </Drawer>
  );
}
