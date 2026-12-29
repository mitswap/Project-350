"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { z } from "zod";
import {
  finishReview,
  saveDraft,
  type ReviewResult,
} from "@/lib/documents/actions";
import { draftProblems } from "@/lib/documents/draft";

const SAVE_AFTER_MS = 1_000;
const TRY_AGAIN_MS = 5_000;

/**
 * The state of a review: the edits with undo, saving them while the student
 * works, and the final check. `toDraft` must not depend on anything else.
 */
export function useReview<State>({
  documentId,
  initial,
  toDraft,
  schema,
}: {
  documentId: string;
  initial: State;
  toDraft: (state: State) => unknown;
  schema: z.ZodType;
}) {
  const [{ state, past }, setHistory] = useState<{
    state: State;
    past: State[];
  }>({ state: initial, past: [] });
  const [saved, setSaved] = useState(initial);
  const [failures, setFailures] = useState(0);
  const [result, setResult] = useState<ReviewResult>();
  const [isPending, startTransition] = useTransition();
  const isSaved = state === saved;

  // Runs again after every edit, every save and every failure, until the last
  // edit is the saved one. An undo during a save is therefore saved as well.
  useEffect(() => {
    if (isSaved || isPending) return;
    const timer = setTimeout(
      async () => {
        const worked = await saveDraft(documentId, toDraft(state)).catch(
          () => false,
        );
        if (worked) setSaved(state);
        setFailures((count) => (worked ? 0 : count + 1));
      },
      failures > 0 ? TRY_AGAIN_MS : SAVE_AFTER_MS,
    );
    return () => clearTimeout(timer);
  }, [documentId, state, isSaved, isPending, failures, toDraft]);

  useEffect(() => {
    if (isSaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isSaved]);

  // Leaving through a link inside the app gives no such warning, so save then.
  const unsaved = useRef<State>(null);
  useEffect(() => {
    unsaved.current = isSaved || isPending ? null : state;
  }, [state, isSaved, isPending]);
  useEffect(
    () => () => {
      if (unsaved.current !== null) {
        saveDraft(documentId, toDraft(unsaved.current)).catch(() => {});
      }
    },
    [documentId, toDraft],
  );

  return {
    state,
    saving: isSaved
      ? ("saved" as const)
      : failures
        ? ("failed" as const)
        : ("saving" as const),
    result,
    isPending,
    canUndo: past.length > 0,
    /** Typing. Not undoable here, because the text box has its own undo. */
    edit: (next: State) =>
      setHistory((history) => ({ ...history, state: next })),
    /** Joining, splitting, adding and deleting. */
    change: (next: State) =>
      setHistory(({ state: before, past: older }) => ({
        state: next,
        past: [...older.slice(-19), before],
      })),
    undo: () =>
      setHistory((history) => {
        const before = history.past.at(-1);
        return before === undefined
          ? history
          : { state: before, past: history.past.slice(0, -1) };
      }),
    finish: () => {
      const draft = toDraft(state);
      const parsed = schema.safeParse(draft);
      if (!parsed.success) {
        setResult({
          message: "Check the marked fields.",
          fields: draftProblems(parsed.error),
        });
        return;
      }
      setResult(undefined);
      startTransition(async () => {
        try {
          // Redirects when it works, so an answer always means a problem.
          setResult(await finishReview(documentId, draft));
        } catch {
          setResult({
            message: "That did not work. Check your connection and try again.",
          });
        }
      });
    },
  };
}
