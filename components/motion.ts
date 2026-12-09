import { useReducedMotion } from "motion/react";

/**
 * How a footnote row arrives: a short slide in from the reading edge with a
 * blur clearing, so each step lands in turn. A fade alone for less motion.
 */
export function useMarkerEnter() {
  if (useReducedMotion())
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1 },
      transition: { duration: 0.12 },
    } as const;
  return {
    initial: { opacity: 0, x: -6, filter: "blur(2px)" },
    animate: { opacity: 1, x: 0, filter: "blur(0px)" },
    transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
  } as const;
}
