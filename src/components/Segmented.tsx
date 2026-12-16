import { motion } from "motion/react";
import type { ReactNode } from "react";
import { silkySpring } from "../lib/motion";

/** Pill tabs whose active background glides between options (shared layoutId). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  size = "md",
  label,
}: {
  options: { value: T; label: ReactNode; disabled?: boolean; title?: string }[];
  value: T;
  onChange: (v: T) => void;
  layoutId: string;
  size?: "sm" | "md";
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="inline-flex items-center gap-0.5 rounded-full border border-hairline bg-[color-mix(in_srgb,var(--color-canvas)_45%,transparent)] p-0.5"
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={o.disabled}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={`relative inline-flex items-center gap-1.5 rounded-full transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${
              size === "sm" ? "px-3 py-1 text-xs" : "px-3.5 py-1.5 text-[13px]"
            } ${active ? "text-ink" : "text-muted hover:text-ink"}`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={silkySpring}
                className="absolute inset-0 rounded-full border border-hairline-accent bg-plush-hover"
              />
            )}
            <span className="relative inline-flex items-center gap-1.5">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
