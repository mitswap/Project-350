"use client";

import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import type { ReactNode } from "react";

/** The last item must finish within 400 ms: 6 steps plus the 250 ms fade. */
const STEP_SECONDS = 0.025;
const MAX_STEPS = 6;

export type StaggerItem = { key: string; content: ReactNode };

/**
 * A list whose items slide to their new places when it is sorted or filtered.
 * The first render is not animated, so server HTML is visible at once.
 */
export function StaggerList({
  items,
  className,
}: {
  items: StaggerItem[];
  className?: string;
}) {
  const step = useReducedMotion() ? 0 : STEP_SECONDS;
  return (
    <ul className={className}>
      <AnimatePresence initial={false} mode="popLayout">
        {items.map(({ key, content }, index) => (
          <m.li
            key={key}
            layout="position"
            initial={{ opacity: 0, y: 12 }}
            animate={{
              opacity: 1,
              y: 0,
              transition: { delay: Math.min(index, MAX_STEPS) * step },
            }}
            exit={{ opacity: 0, scale: 0.98 }}
          >
            {content}
          </m.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
