"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import type { ReactNode } from "react";

const STEP_SECONDS = 0.04;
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
              transition: { delay: Math.min(index, MAX_STEPS) * STEP_SECONDS },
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
