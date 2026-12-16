import { useEffect, useRef, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "@phosphor-icons/react";
import { backdrop, silkySpring } from "../lib/motion";
import { useEscape } from "../lib/escape";

/** Quiet slide-over from the right. Esc or the backdrop closes it. */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  width = 460,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  width?: number;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEscape(onClose, open);
  const panel = useRef<HTMLDivElement>(null);
  const returnTo = useRef<Element | null>(null);

  useEffect(() => {
    if (open) {
      returnTo.current = document.activeElement;
      requestAnimationFrame(() => panel.current?.focus());
    } else if (returnTo.current instanceof HTMLElement) {
      returnTo.current.focus();
    }
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-40">
          <motion.div {...backdrop} className="absolute inset-0 bg-backdrop backdrop-blur-[2px]" onClick={onClose} />
          <motion.aside
            ref={panel}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            initial={{ x: 32, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 24, opacity: 0, transition: { duration: 0.2 } }}
            transition={silkySpring}
            style={{ width: `min(${width}px, 100vw)` }}
            className="absolute inset-y-2 right-2 flex flex-col overflow-hidden rounded-[var(--radius-modal)] border border-hairline bg-[color-mix(in_srgb,var(--color-surface)_22%,var(--color-canvas))] shadow-[var(--shadow-lift)] outline-none max-sm:inset-y-0 max-sm:right-0 max-sm:rounded-none"
          >
            <header className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
              <div className="min-w-0 flex-1">
                <div className="font-display text-2xl italic">{title}</div>
                {subtitle && <div className="mt-1 text-sm text-muted">{subtitle}</div>}
              </div>
              <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
                <X size={18} weight="light" />
              </button>
            </header>
            <div className="hairline mx-6" />
            <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
            {footer && (
              <>
                <div className="hairline mx-6" />
                <div className="px-6 py-4">{footer}</div>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
