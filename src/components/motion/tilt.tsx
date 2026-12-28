"use client";

import { useMotionValue, useReducedMotion, useSpring } from "motion/react";
import * as m from "motion/react-m";
import type { PointerEvent } from "react";

const MAX_DEGREES = 5;
const SPRING = { stiffness: 220, damping: 22 };

/** Leans its content towards the mouse. Does nothing on touch screens. */
export function Tilt({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const rotateX = useSpring(useMotionValue(0), SPRING);
  const rotateY = useSpring(useMotionValue(0), SPRING);

  function lean(event: PointerEvent<HTMLDivElement>) {
    if (reduced || event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    rotateY.set(
      ((event.clientX - box.left) / box.width - 0.5) * 2 * MAX_DEGREES,
    );
    rotateX.set(
      ((event.clientY - box.top) / box.height - 0.5) * -2 * MAX_DEGREES,
    );
  }

  function settle() {
    rotateX.set(0);
    rotateY.set(0);
  }

  return (
    <m.div
      className={className}
      style={{ rotateX, rotateY, transformPerspective: 900 }}
      onPointerMove={lean}
      onPointerLeave={settle}
    >
      {children}
    </m.div>
  );
}
