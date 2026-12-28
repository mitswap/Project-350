import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Built on <details>, so it opens without JavaScript and by keyboard. */
export function Disclosure({
  summary,
  children,
  className,
}: {
  summary: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <details
      className={cn("group glass-strong rounded-card open:pb-5", className)}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-4 rounded-card px-5 py-4 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">{summary}</span>
        <ChevronDown
          aria-hidden
          className="motion-ui size-5 shrink-0 group-open:rotate-180"
        />
      </summary>
      <div className="settle px-5">{children}</div>
    </details>
  );
}
