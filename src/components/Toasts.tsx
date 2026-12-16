import { AnimatePresence, motion } from "motion/react";
import { useToasts } from "../data/ui";
import { silkySpring } from "../lib/motion";

export function Toasts() {
  const toasts = useToasts((s) => s.toasts);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex flex-col items-center gap-2 max-md:bottom-20">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, transition: { duration: 0.2 } }}
            transition={silkySpring}
            className="rounded-full border border-hairline-accent bg-[color-mix(in_srgb,var(--color-surface)_40%,var(--color-canvas))] px-4 py-2 text-sm text-ink shadow-[var(--shadow-lift)]"
          >
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
