"use client";

import { Star } from "lucide-react";
import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import type { Stars } from "@/lib/topic-score";
import { cn } from "@/lib/utils";

const POSITIONS = [1, 2, 3, 4, 5];
/** The fifth star must finish within 400 ms: 5 steps plus the 250 ms fill. */
const STEP_SECONDS = 0.03;

/** Read-only stars that fill one after another when the rating changes. */
export function StarRating({
  stars,
  className,
}: {
  stars: Stars;
  className?: string;
}) {
  const step = useReducedMotion() ? 0 : STEP_SECONDS;
  return (
    <span
      role="img"
      aria-label={stars === 0 ? "Not seen yet" : `${stars} out of 5 stars`}
      className={cn("inline-flex shrink-0 gap-0.5", className)}
    >
      {POSITIONS.map((position) => {
        const filled = position <= stars;
        return (
          <span key={position} className="relative size-5">
            <Star
              aria-hidden
              className="absolute inset-0 size-full text-star-empty"
            />
            <m.span
              className="absolute inset-0"
              initial={false}
              animate={{ opacity: filled ? 1 : 0, scale: filled ? 1 : 0.3 }}
              transition={{ delay: filled ? position * step : 0 }}
            >
              <Star aria-hidden className="size-full fill-star text-star" />
            </m.span>
          </span>
        );
      })}
    </span>
  );
}
