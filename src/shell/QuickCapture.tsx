import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Tray } from "@phosphor-icons/react";
import { useOverlays, toast } from "../data/ui";
import { useData } from "../data/store";
import { backdrop, modalPanel } from "../lib/motion";
import { useEscape } from "../lib/escape";

/** Cmd/Ctrl + K from anywhere: one field, Enter, and it is in the Inbox. */
export function QuickCapture() {
  const open = useOverlays((s) => s.capture);
  const set = useOverlays((s) => s.set);
  const createTask = useData((s) => s.createTask);
  const [text, setText] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        set({ capture: !useOverlays.getState().capture });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [set]);

  const close = () => {
    set({ capture: false });
    setText("");
  };
  useEscape(close, open);

  async function save() {
    const title = text.trim();
    if (!title) return;
    close();
    const task = await createTask({ title, area: "inbox" });
    if (task) toast("Saved to Inbox");
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[20vh]">
          <motion.div {...backdrop} className="absolute inset-0 bg-backdrop backdrop-blur-[3px]" onClick={close} />
          <motion.div
            {...modalPanel}
            role="dialog"
            aria-modal="true"
            aria-label="Quick capture"
            className="relative w-full max-w-xl rounded-[var(--radius-modal)] border border-hairline-accent bg-[color-mix(in_srgb,var(--color-surface)_30%,var(--color-canvas))] p-2 shadow-[var(--shadow-lift)]"
          >
            <div className="flex items-center gap-3 px-4 pt-2.5 pb-1">
              <Tray size={18} weight="light" className="text-accent" />
              <input
                autoFocus
                value={text}
                maxLength={500}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    save();
                  }
                }}
                placeholder="A thought, a bug, a reminder…"
                className="ghost-input py-2 text-lg placeholder:text-muted/70"
                aria-label="Capture"
              />
            </div>
            <div className="hairline mx-4 my-1.5" />
            <p className="tabular flex justify-between px-4 pb-2 text-[11px] text-muted">
              <span>Enter · save to Inbox</span>
              <span>Esc · close</span>
            </p>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
