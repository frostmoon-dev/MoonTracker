import { motion, type HTMLMotionProps } from "motion/react";
import { useFocusMode } from "../data/focus";
import { FOCUS_DIM_OPACITY, gentleEase } from "../lib/motion";

/** Peripheral UI that softly dims while Focus Mode is on. */
export function Dimmable({ spotlight = false, ...props }: HTMLMotionProps<"div"> & { spotlight?: boolean }) {
  const focusing = useFocusMode();
  const dim = focusing && !spotlight;
  return (
    <motion.div
      animate={{ opacity: dim ? FOCUS_DIM_OPACITY : 1 }}
      transition={{ duration: 0.6, ease: gentleEase }}
      {...props}
    />
  );
}
