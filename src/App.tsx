import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { CircleNotch, Moon } from "@phosphor-icons/react";
import { COLOR_SLOTS, type AppearanceState } from "../shared/theme";
import { syncThemeFromServer } from "./theme/engine";

/*
 * Step 1 placeholder: a quiet token specimen that proves the colour layer,
 * the font layer, tabular numerals and the API round-trip all work.
 * It is replaced by the lock screen and workspace in the next steps.
 */

const SWATCH_LABELS: Record<(typeof COLOR_SLOTS)[number], string> = {
  canvas: "Black Diamond",
  surface: "Odyssey",
  muted: "Pewter Blue",
  ink: "Milky Quartz",
  accent: "Electrum",
  warm: "Criollo Cacao",
};

function greeting(hour: number) {
  if (hour < 5) return "Still awake.";
  if (hour < 12) return "Good morning.";
  if (hour < 18) return "Good afternoon.";
  return "Good evening.";
}

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

const reveal = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const } },
};

export function App() {
  const now = useNow();
  const [api, setApi] = useState<"loading" | "ok" | "offline">("loading");
  const [appearance, setAppearance] = useState<AppearanceState | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    syncThemeFromServer(ctrl.signal)
      .then((s) => {
        setAppearance(s);
        setApi("ok");
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) {
          console.warn(e);
          setApi("offline");
        }
      });
    return () => ctrl.abort();
  }, []);

  const activePalette = appearance?.palettes.find((p) => p.id === appearance.active.paletteId);
  const activeType = appearance?.typographies.find((t) => t.id === appearance.active.typographyId);

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center px-6 py-16">
      <motion.div
        initial="hidden"
        animate="show"
        variants={{ show: { transition: { staggerChildren: 0.05 } } }}
        className="flex flex-col gap-8"
      >
        <motion.header variants={reveal} className="flex items-end justify-between gap-6">
          <div>
            <p className="mb-2 flex items-center gap-2 text-sm text-muted">
              <Moon size={16} weight="light" />
              MoonTracker <span aria-hidden>·</span> design tokens
            </p>
            <h1 className="text-5xl italic text-ink">{greeting(now.getHours())}</h1>
            <p className="mt-2 font-display text-lg italic text-muted">
              {now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
            </p>
          </div>
          <time className="tabular text-2xl text-accent" dateTime={now.toISOString()}>
            {now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
          </time>
        </motion.header>

        <motion.section
          variants={reveal}
          className="theme-surface rounded-[var(--radius-card)] border border-hairline bg-plush p-6 shadow-[var(--shadow-plush)]"
        >
          <h2 className="mb-5 text-xl italic">Palette</h2>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {COLOR_SLOTS.map((slot) => (
              <li key={slot} className="flex items-center gap-3">
                <span
                  className="size-9 shrink-0 rounded-full border border-hairline"
                  style={{ background: `var(--color-${slot})` }}
                />
                <span className="leading-tight">
                  <span className="block text-sm text-ink">{SWATCH_LABELS[slot]}</span>
                  <span className="tabular text-xs text-muted">--color-{slot}</span>
                </span>
              </li>
            ))}
          </ul>
        </motion.section>

        <motion.section
          variants={reveal}
          className="theme-surface rounded-[var(--radius-card)] border border-hairline-accent bg-plush p-6 shadow-[var(--shadow-plush)]"
        >
          <h2 className="mb-1 text-xl italic">Typography</h2>
          <p className="mb-5 text-sm text-muted">
            Display, body and mono are their own layer and swap without touching colour.
          </p>
          <p className="font-display text-3xl italic">A quiet desk, a warm lamp.</p>
          <p className="mt-2 text-ink">
            Drop a thought, pick one small step, and come back to it later.
          </p>
          <p className="tabular mt-3 text-sm text-muted">25:00 · 45:00 · 60:00 · DEV-142</p>
          <div className="mt-6 flex flex-wrap gap-2">
            <span className="rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-canvas">Primary pill</span>
            <span className="rounded-full border border-hairline-accent bg-accent-soft px-4 py-1.5 text-sm text-accent">
              Active
            </span>
            <span className="rounded-full bg-warm-soft px-4 py-1.5 text-sm text-ink">Life admin</span>
          </div>
        </motion.section>

        <motion.footer variants={reveal} className="flex items-center gap-2 text-sm text-muted">
          {api === "loading" && <CircleNotch size={14} weight="light" className="animate-spin" />}
          {api === "ok" && (
            <>
              <span className="size-1.5 rounded-full bg-accent" />
              Local API connected <span aria-hidden>·</span> {activePalette?.name} <span aria-hidden>·</span>{" "}
              {activeType?.name}
            </>
          )}
          {api === "offline" && (
            <>
              <span className="size-1.5 rounded-full bg-warm" />
              Local API not reachable <span aria-hidden>—</span> run <code className="tabular">npm run dev</code>
            </>
          )}
        </motion.footer>
      </motion.div>
    </main>
  );
}
