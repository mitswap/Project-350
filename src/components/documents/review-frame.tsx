"use client";

import { Merge, Plus, Split, Trash2, Undo2 } from "lucide-react";
import { useRef, useState, type ReactNode, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextAreaField } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import type { useReview } from "./use-review";

type Review = ReturnType<typeof useReview<unknown>>;

const SAVING = {
  saved: "Your edits are saved as a draft.",
  saving: "Saving your edits…",
  failed: "Your last edits are not saved yet. Check your connection.",
};

/** What both editors share: the list, adding, undo, and the final button. */
export function ReviewFrame({
  review,
  header,
  children,
  count,
  add,
  onAdd,
  submit,
  general,
}: {
  review: Omit<Review, "state" | "edit" | "change">;
  header: ReactNode;
  children: ReactNode;
  count: string;
  add: string;
  onAdd: () => void;
  submit: string;
  /** A problem with the list as a whole. */
  general?: string;
}) {
  const { result, isPending, canUndo, undo, finish, saving } = review;
  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        finish();
      }}
    >
      <Card solid>{header}</Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{count}</h2>
        <Button variant="glass" disabled={!canUndo} onClick={undo}>
          <Undo2 aria-hidden />
          Undo
        </Button>
      </div>
      <ol className="flex flex-col gap-4">{children}</ol>
      <Button variant="glass" className="self-start" onClick={onAdd}>
        <Plus aria-hidden />
        {add}
      </Button>
      {result && !isPending && (
        <Message kind="error">
          {result.message} {general}
        </Message>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving…" : submit}
        </Button>
        <p role="status" className="text-sm text-muted">
          {SAVING[saving]}
        </p>
      </div>
    </form>
  );
}

/** One question or chapter, with the buttons that change the list. */
export function ReviewBlock({
  name,
  label,
  hint,
  error,
  text,
  isFirst,
  splitHelp,
  onText,
  onJoin,
  onSplit,
  onDelete,
  children,
}: {
  /** Such as "question 2", for screen readers. */
  name: string;
  label: string;
  hint?: string;
  error?: string;
  text: string;
  isFirst: boolean;
  splitHelp: string;
  onText: (text: string) => void;
  onJoin: () => void;
  /** Returns false if there is nothing on one side of the cursor. */
  onSplit: (cursor: number) => boolean;
  onDelete: () => void;
  children: ReactNode;
}) {
  const box: RefObject<HTMLTextAreaElement | null> = useRef(null);
  const [needsCursor, setNeedsCursor] = useState(false);
  return (
    <li>
      <Card
        solid
        role="group"
        aria-label={name}
        className="flex flex-col gap-4 p-4 md:p-6"
      >
        {children}
        <TextAreaField
          ref={box}
          label={label}
          hint={hint}
          error={error}
          value={text}
          onChange={(event) => {
            setNeedsCursor(false);
            onText(event.target.value);
          }}
        />
        {needsCursor && (
          <p role="status" className="text-sm font-medium text-accent">
            {splitHelp}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {!isFirst && (
            <Button
              variant="glass"
              aria-label={`Join ${name} with the one above`}
              onClick={onJoin}
            >
              <Merge aria-hidden />
              Join above
            </Button>
          )}
          <Button
            variant="glass"
            aria-label={`Split ${name} at the cursor`}
            onClick={() =>
              setNeedsCursor(!onSplit(box.current?.selectionStart ?? 0))
            }
          >
            <Split aria-hidden />
            Split
          </Button>
          <Button
            variant="danger"
            aria-label={`Delete ${name}`}
            onClick={onDelete}
          >
            <Trash2 aria-hidden />
            Delete
          </Button>
        </div>
      </Card>
    </li>
  );
}
