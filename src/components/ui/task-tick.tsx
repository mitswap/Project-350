"use client";

import { Check } from "lucide-react";
import * as m from "motion/react-m";
import type { ReactNode } from "react";

const POP = { type: "spring", stiffness: 520, damping: 18 } as const;

export function TaskTick({
  checked,
  onCheckedChange,
  children,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <span className="relative grid size-7 shrink-0 place-items-center">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onCheckedChange(event.target.checked)}
          className="absolute inset-0 size-full cursor-pointer appearance-none rounded-control border-2 border-control"
        />
        <m.span
          aria-hidden
          className="pointer-events-none absolute inset-0 grid place-items-center rounded-control bg-primary text-on-primary"
          initial={false}
          animate={{ scale: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
          transition={POP}
        >
          <Check className="size-5" strokeWidth={3} />
        </m.span>
      </span>
      <span className={checked ? "text-muted line-through" : undefined}>
        {children}
      </span>
    </label>
  );
}
