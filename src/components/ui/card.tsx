import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** `solid` is the more opaque surface, for long text. */
export function Card({
  className,
  solid = false,
  ...props
}: ComponentProps<"div"> & { solid?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-card p-6",
        solid ? "glass-strong" : "glass",
        className,
      )}
      {...props}
    />
  );
}
