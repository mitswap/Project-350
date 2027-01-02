import { FlaskConical } from "lucide-react";
import { isMockAi } from "@/lib/ai";

/** Without real AI the results are fixed samples, and must never look real. */
export function SampleNotice() {
  if (!isMockAi()) return null;
  return (
    <p className="flex items-start gap-3 rounded-control border border-accent bg-surface p-4">
      <FlaskConical aria-hidden className="mt-0.5 size-5 shrink-0" />
      <span className="min-w-0">
        <strong>Sample mode.</strong> Real AI is switched off here. The
        questions, topics and answers you get are fixed examples, not made for
        your files.
      </span>
    </p>
  );
}
