import type { Transition, Variants } from "motion/react";

/*
 * Signature physics. Everything should feel like turning a page in a heavy
 * notebook: fluid, settled, never bouncy.
 */

/** Fluid spring with no cartoonish overshoot. */
export const silkySpring = { type: "spring", stiffness: 260, damping: 28, mass: 0.9 } as const satisfies Transition;

/** Smooth deceleration for fades and reveals. */
export const gentleEase = [0.22, 1, 0.36, 1] as const;

export const fadeTransition = { duration: 0.45, ease: gentleEase } as const satisfies Transition;

/** Parent that reveals its children one after another. */
export const stagger = (each = 0.05, delayChildren = 0): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: each, delayChildren } },
});

/** Child of `stagger`: rises softly into place. */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: gentleEase } },
};

/** Props for items in an animated list (use with `layout` + AnimatePresence). */
export const listItem = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, x: 14, transition: { duration: 0.22, ease: gentleEase } },
  transition: silkySpring,
} as const;

/** Wrong password: a small, polite shake. */
export const shakeKeyframes = { x: [-6, 6, -4, 4, 0] };

/** Peripheral UI during Focus Mode. */
export const FOCUS_DIM_OPACITY = 0.35;

/** Weightless entrance for modals. */
export const modalPanel = {
  initial: { opacity: 0, scale: 0.97, y: 8 },
  animate: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.98, y: 4, transition: { duration: 0.18, ease: gentleEase } },
  transition: silkySpring,
} as const;

export const backdrop = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.25, ease: gentleEase },
} as const;
