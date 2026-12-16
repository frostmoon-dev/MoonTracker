import type { ReactNode } from "react";
import { motion } from "motion/react";
import { fadeUp } from "../lib/motion";

export function ViewHeader({ title, meta, actions }: { title: ReactNode; meta?: ReactNode; actions?: ReactNode }) {
  return (
    <motion.header variants={fadeUp} className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-4xl italic leading-tight">{title}</h1>
        {meta && <p className="mt-1.5 text-sm text-muted">{meta}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </motion.header>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center font-display text-lg italic text-muted">{children}</p>;
}
