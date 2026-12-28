"use client";

import { Check } from "lucide-react";
import { ToggleGroup } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Filter chips. `type="single"` picks one, `type="multiple"` picks several. */
export function Chips({
  className,
  ...props
}: ComponentProps<typeof ToggleGroup.Root>) {
  return (
    <ToggleGroup.Root
      className={cn("flex flex-wrap gap-2", className)}
      {...props}
    />
  );
}

/** The tick means that color is never the only sign of selection. */
export function Chip({
  className,
  children,
  ...props
}: ComponentProps<typeof ToggleGroup.Item>) {
  return (
    <ToggleGroup.Item
      className={cn(
        "group motion-ui inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-control bg-surface px-4 text-base font-medium active:scale-[0.97] data-[state=on]:border-primary data-[state=on]:text-primary",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        className="grid size-5 place-items-center rounded-full border border-current"
      >
        <Check className="motion-ui size-3.5 scale-50 opacity-0 group-data-[state=on]:scale-100 group-data-[state=on]:opacity-100" />
      </span>
      {children}
    </ToggleGroup.Item>
  );
}
