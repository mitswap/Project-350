"use client";

import { LazyMotion, MotionConfig } from "motion/react";
import { DURATION, EASE_UI } from "./timing";

const loadFeatures = () => import("./features").then((mod) => mod.default);

/** Loads the animation engine after the page. Content is visible without it. */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig
        reducedMotion="user"
        transition={{ duration: DURATION.base, ease: EASE_UI }}
      >
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
