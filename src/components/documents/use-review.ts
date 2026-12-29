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
  const [saving, setSaving] = useState<"saved" | "saving" | "failed">("saved");
  const [result, setResult] = useState<ReviewResult>();
  const [isPending, startTransition] = useTransition();
  const lastSaved = useRef(initial);
  const isFinishing = useRef(false);

  useEffect(() => {
    if (state === lastSaved.current) return;
    const timer = setTimeout(async () => {
      if (isFinishing.current) return;
      setSaving("saving");
      const isSaved = await saveDraft(documentId, toDraft(state)).catch(
        () => false,
      );
      if (isSaved) lastSaved.current = state;
      setSaving(isSaved ? "saved" : "failed");
    }, SAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [documentId, state, toDraft]);

  return {
    state,
    saving,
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
      isFinishing.current = true;
      startTransition(async () => {
        try {
          // Redirects when it works, so an answer always means a problem.
          setResult(await finishReview(documentId, draft));
        } catch {
          setResult({
            message: "That did not work. Check your connection and try again.",
          });
        }
        isFinishing.current = false;
      });
    },
  };
}
