"use client";

import { Star } from "lucide-react";
import * as m from "motion/react-m";
import type { Stars } from "@/lib/topic-score";
import { cn } from "@/lib/utils";

const POSITIONS = [1, 2, 3, 4, 5];
const STEP_SECONDS = 0.05;

/** Read-only stars that fill one after another when the rating changes. */
export function StarRating({
  stars,
  className,
}: {
  stars: Stars;
  className?: string;
}) {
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
              transition={{ delay: filled ? position * STEP_SECONDS : 0 }}
            >
              <Star aria-hidden className="size-full fill-star text-star" />
            </m.span>
          </span>
        );
      })}
    </span>
  );
}
