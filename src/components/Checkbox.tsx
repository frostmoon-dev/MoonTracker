import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { gentleEase } from "../lib/motion";

/**
 * Tactile checkbox: the tick draws itself in champagne gold, with a brief halo.
 */
export function Checkbox({
  checked,
  onChange,
  label,
  size = 20,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  size?: number;
}) {
  const [halo, setHalo] = useState(0);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        if (!checked) setHalo((h) => h + 1);
        onChange(!checked);
      }}
      style={{ width: size, height: size }}
      className="relative grid shrink-0 cursor-pointer place-items-center rounded-[7px] border transition-colors duration-200"
      data-checked={checked}
    >
      <span
        aria-hidden
        className="absolute inset-0 rounded-[6px] transition-colors duration-300"
        style={{
          background: checked ? "var(--color-accent-soft)" : "transparent",
          boxShadow: checked
            ? "inset 0 0 0 1px color-mix(in srgb, var(--color-accent) 55%, transparent)"
            : "inset 0 0 0 1px color-mix(in srgb, var(--color-muted) 45%, transparent)",
        }}
      />
      <AnimatePresence>
        {checked && halo > 0 && (
          <motion.span
            key={halo}
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[7px] bg-accent"
            initial={{ opacity: 0.35, scale: 1 }}
            animate={{ opacity: 0, scale: 2 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: gentleEase }}
          />
        )}
      </AnimatePresence>
      <svg viewBox="0 0 20 20" className="relative" style={{ width: size * 0.72, height: size * 0.72 }} aria-hidden>
        <motion.path
          d="M4.5 10.5 8.2 14 15.5 6.5"
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
          transition={{ pathLength: { duration: 0.38, ease: gentleEase }, opacity: { duration: 0.12 } }}
        />
      </svg>
    </button>
  );
}
