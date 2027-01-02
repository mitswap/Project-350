"use client";

import { Check, Loader } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Card } from "@/components/ui/card";
import { resumeDocument } from "@/lib/documents/actions";

const POLL_MS = 2_500;
const STEPS = ["uploaded", "extracting", "structuring"] as const;
/** Notes have no questions or chapters to find. */
const NOTES_STEPS = ["uploaded", "extracting"] as const;
const LABELS = {
  uploaded: "Saved",
  extracting: "Reading the text",
  structuring: "Finding the parts",
};

/** Follows a job that runs on the server, and restarts it if it was stopped. */
export function Progress({
  id,
  status,
  isStalled,
  isNotes = false,
}: {
  id: string;
  status: (typeof STEPS)[number];
  isStalled: boolean;
  isNotes?: boolean;
}) {
  const router = useRouter();
  useEffect(() => {
    // Safe to repeat: only one worker can claim a document.
    const resume = () => {
      if (isStalled) resumeDocument(id).catch(() => {});
    };
    resume();
    const timer = setInterval(() => {
      resume();
      router.refresh();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [router, id, isStalled]);

  const steps = isNotes ? NOTES_STEPS : STEPS;
  // Pasted notes skip the reading, and are then ready at once.
  const current = Math.min(STEPS.indexOf(status), steps.length - 1);
  return (
    <Card solid className="flex flex-col gap-5">
      <p role="status" className="text-xl font-semibold">
        {LABELS[steps[current]!]}…
      </p>
      <ol className="flex flex-col gap-3">
        {steps.map((step, index) => (
          <li
            key={step}
            aria-current={index === current ? "step" : undefined}
            className="flex items-center gap-3 aria-[current=step]:font-semibold"
          >
            {index < current ? (
              <Check aria-hidden className="size-5 text-primary" />
            ) : (
              <Loader
                aria-hidden
                className={`size-5 text-muted ${index === current ? "skeleton" : ""}`}
              />
            )}
            {LABELS[step]}
            {index < current && <span className="sr-only">(done)</span>}
          </li>
        ))}
      </ol>
      <p className="text-muted">
        This often takes under a minute. You can close this page: the work goes
        on, and you will find the result here.
      </p>
    </Card>
  );
}
