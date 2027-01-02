"use client";

import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { setQuestionTopic } from "@/lib/analysis/actions";
import type { Source, Topic } from "@/lib/analysis/analyse";

const OUTSIDE = "outside";

/** Opens on demand, because a long syllabus makes a long list for each question. */
export function TopicPicker({
  question,
  syllabus,
  isGuess = false,
  onSaved,
}: {
  question: Source;
  syllabus: Topic[];
  /** The topic is only a guess, so the student can accept it with one click. */
  isGuess?: boolean;
  onSaved: (message: string) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);
  const [choice, setChoice] = useState(question.topicId ?? "");
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();
  const titleOf = (id: string) =>
    syllabus.find((topic) => topic.id === id)?.title;

  const save = (picked: string) =>
    startTransition(async () => {
      // The question may leave this list, so the keyboard goes back to its heading.
      const list = root.current?.closest("details")?.querySelector("summary");
      try {
        const topicId = picked === OUTSIDE ? null : picked;
        const result = await setQuestionTopic(question.id, topicId);
        setError(result.error);
        if (result.error) return;
        setIsOpen(false);
        list?.focus({ preventScroll: true });
        onSaved(
          topicId
            ? `Saved under ${titleOf(topicId)}. The stars are up to date.`
            : "Saved as not in the syllabus. The stars are up to date.",
        );
      } catch {
        setError("That did not work. Please try again.");
      }
    });

  const chapters = [...new Set(syllabus.map(({ chapterId }) => chapterId))];
  const name = `question ${question.number ?? ""} of ${question.paper}`;
  return (
    <div ref={root} className="flex flex-col items-start gap-3">
      {!isOpen ? (
        <div className="flex flex-wrap gap-2">
          {isGuess && question.topicId && (
            <Button
              disabled={isPending}
              onClick={() => save(question.topicId!)}
              aria-label={`Yes, that is right: ${name}`}
            >
              {isPending ? "Saving…" : "Yes, that is right"}
            </Button>
          )}
          <Button
            variant="glass"
            disabled={isPending}
            autoFocus={wasOpen}
            onClick={() => setIsOpen(true)}
            aria-label={`${question.topicId ? "Change" : "Choose"} topic: ${name}`}
          >
            {question.topicId ? "Change topic" : "Choose topic"}
          </Button>
        </div>
      ) : (
        <div className="flex w-full flex-col gap-3">
          <SelectField
            label="Topic"
            autoFocus
            value={choice}
            onChange={(event) => setChoice(event.target.value)}
          >
            <option value="" disabled>
              Choose a topic
            </option>
            <option value={OUTSIDE}>Not in the syllabus</option>
            {chapters.map((chapterId) => {
              const topics = syllabus.filter(
                (topic) => topic.chapterId === chapterId,
              );
              return (
                <optgroup key={chapterId} label={topics[0]?.chapter}>
                  {topics.map(({ id, title }) => (
                    <option key={id} value={id}>
                      {title}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </SelectField>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={isPending || !choice}
              onClick={() => save(choice)}
            >
              {isPending ? "Saving…" : "Save topic"}
            </Button>
            <Button
              variant="glass"
              disabled={isPending}
              onClick={() => {
                setWasOpen(true);
                setIsOpen(false);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
      {error && <Message kind="error">{error}</Message>}
    </div>
  );
}
