"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { DURATION } from "./timing";

/**
 * Counts to a new value when it changes. React always renders the true value;
 * only the intermediate frames are written to the page directly.
 */
export function CountUp({
  value,
  decimals = 0,
}: {
  value: number;
  decimals?: number;
}) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);

  useEffect(() => {
    const node = ref.current;
    const from = shown.current;
    if (!node || from === value) return;
    const finish = () => {
      shown.current = value;
      node.textContent = value.toFixed(decimals);
    };
    if (reduced) return finish();

    let frame = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const t = Math.min((now - started) / (DURATION.slow * 1000), 1);
      if (t === 1) return finish();
      shown.current = from + (value - from) * (1 - (1 - t) ** 3);
      node.textContent = shown.current.toFixed(decimals);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, decimals, reduced]);

  const text = value.toFixed(decimals);
  return (
    <>
      <span ref={ref} aria-hidden className="tabular-nums">
        {text}
      </span>
      <span className="sr-only">{text}</span>
    </>
  );
}
