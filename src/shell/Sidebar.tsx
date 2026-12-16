import { motion } from "motion/react";
import {
  CalendarBlank,
  Code,
  LockSimple,
  Moon,
  Plant,
  SunHorizon,
  Swatches,
  Tray,
  type Icon,
} from "@phosphor-icons/react";
import { useNav, useOverlays, type View } from "../data/ui";
import { useData } from "../data/store";
import { silkySpring } from "../lib/motion";
import { lock } from "../auth/session";

const NAV: { view: View; label: string; icon: Icon }[] = [
  { view: "today", label: "Today", icon: SunHorizon },
  { view: "inbox", label: "Inbox", icon: Tray },
  { view: "dev", label: "Dev", icon: Code },
  { view: "meetings", label: "Meetings", icon: CalendarBlank },
  { view: "life", label: "Life", icon: Plant },
];

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

function useInboxCount() {
  return useData((s) => s.tasks.filter((t) => t.area === "inbox").length);
}

export function Sidebar() {
  const { view, go } = useNav();
  const setOverlay = useOverlays((s) => s.set);
  const inbox = useInboxCount();

  return (
    <nav
      aria-label="Main"
      className="theme-surface sticky top-0 flex h-dvh w-[232px] shrink-0 flex-col border-r border-hairline bg-sidebar px-4 py-6 max-md:hidden"
    >
      <div className="mb-9 flex items-center gap-2.5 px-3">
        <Moon size={18} weight="light" className="text-accent" />
        <span className="font-display text-lg italic">MoonTracker</span>
      </div>

      <ul className="flex flex-col gap-1">
        {NAV.map(({ view: v, label, icon: I }) => {
          const active = v === view;
          return (
            <li key={v}>
              <button
                type="button"
                onClick={() => go(v)}
                aria-current={active ? "page" : undefined}
                className={`relative flex w-full items-center gap-3 rounded-full px-3.5 py-2 text-left text-[14px] transition-colors duration-200 ${
                  active ? "text-ink" : "text-muted hover:text-ink"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    transition={silkySpring}
                    className="absolute inset-0 rounded-full border border-hairline-accent bg-plush-hover"
                  />
                )}
                <I size={18} weight={active ? "regular" : "light"} className={`relative ${active ? "text-accent" : ""}`} />
                <span className="relative flex-1">{label}</span>
                {v === "inbox" && inbox > 0 && (
                  <span className="tabular relative text-xs text-muted">{inbox}</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        onClick={() => setOverlay({ capture: true })}
        className="mt-6 flex items-center justify-between rounded-full border border-dashed border-hairline px-3.5 py-2 text-[13px] text-muted transition-colors hover:border-hairline-accent hover:text-ink"
      >
        Capture a thought
        <kbd className="tabular text-[11px]">{isMac ? "⌘K" : "Ctrl K"}</kbd>
      </button>

      <div className="mt-auto flex flex-col gap-1">
        <button
          type="button"
          onClick={() => setOverlay({ appearance: true })}
          className="flex items-center gap-3 rounded-full px-3.5 py-2 text-[13px] text-muted transition-colors hover:text-ink"
        >
          <Swatches size={17} weight="light" />
          Appearance
        </button>
        <button
          type="button"
          onClick={() => lock()}
          className="flex items-center gap-3 rounded-full px-3.5 py-2 text-[13px] text-muted transition-colors hover:text-ink"
        >
          <LockSimple size={17} weight="light" />
          Lock
        </button>
      </div>
    </nav>
  );
}

/** Compact bottom bar for small screens. */
export function MobileNav() {
  const { view, go } = useNav();
  const setOverlay = useOverlays((s) => s.set);
  return (
    <nav aria-label="Main" className="fixed inset-x-3 bottom-3 z-30 flex items-center justify-around rounded-full border border-hairline bg-sidebar px-2 py-1.5 shadow-[var(--shadow-lift)] md:hidden">
      {NAV.map(({ view: v, label, icon: I }) => {
        const active = v === view;
        return (
          <button key={v} type="button" onClick={() => go(v)} aria-label={label} className={`relative grid size-10 place-items-center rounded-full ${active ? "text-accent" : "text-muted"}`}>
            {active && <motion.span layoutId="nav-pill-mobile" transition={silkySpring} className="absolute inset-0 rounded-full bg-plush-hover" />}
            <I size={19} weight="light" className="relative" />
          </button>
        );
      })}
      <button type="button" onClick={() => setOverlay({ appearance: true })} aria-label="Appearance" className="grid size-10 place-items-center text-muted">
        <Swatches size={19} weight="light" />
      </button>
      <button type="button" onClick={() => lock()} aria-label="Lock" className="grid size-10 place-items-center text-muted">
        <LockSimple size={19} weight="light" />
      </button>
    </nav>
  );
}
