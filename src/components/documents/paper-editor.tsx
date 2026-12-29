"use client";

import { useState } from "react";
import { Field, SelectField } from "@/components/ui/field";
import {
  joinQuestions,
  joinWithAbove,
  newId,
  newQuestion,
  splitAtCursor,
  splitQuestion,
  toNumber,
  type QuestionBlock,
} from "@/lib/documents/blocks";
import {
  paperSchema,
  QUESTION_TYPES,
  type PaperDraft,
} from "@/lib/documents/draft";
import { ReviewBlock, ReviewFrame } from "./review-frame";
import { useReview } from "./use-review";

type State = { examName: string; year: string; blocks: QuestionBlock[] };

const toDraft = ({ examName, year, blocks }: State) => ({
  examName: examName || null,
  year: toNumber(year),
  questions: blocks.map(({ number, text, type, marks }) => ({
    number: number || null,
    body: text,
    type: type || null,
    marks: toNumber(marks),
  })),
});

const fromDraft = ({ examName, year, questions }: PaperDraft): State => ({
  examName: examName ?? "",
  year: year?.toString() ?? "",
  blocks: questions.map(({ number, body, type, marks }) => ({
    id: newId(),
    text: body,
    number: number ?? "",
    type: type ?? "",
    marks: marks?.toString() ?? "",
  })),
});

export function PaperEditor({
  documentId,
  draft,
}: {
  documentId: string;
  draft: PaperDraft;
}) {
  const [initial] = useState(() => fromDraft(draft));
  const review = useReview({
    documentId,
    initial,
    toDraft,
    schema: paperSchema,
  });
  const { state, edit, change } = review;
  const { blocks } = state;
  const problems = review.result?.fields ?? {};
  const setBlocks = (next: QuestionBlock[] | null) => {
    if (next) change({ ...state, blocks: next });
    return next !== null;
  };
  const editBlock = (index: number, changes: Partial<QuestionBlock>) =>
    edit({
      ...state,
      blocks: blocks.map((block, i) =>
        i === index ? { ...block, ...changes } : block,
      ),
    });

  return (
    <ReviewFrame
      review={review}
      count={`Questions (${blocks.length})`}
      add="Add a question"
      onAdd={() => setBlocks([...blocks, newQuestion()])}
      submit="Save this paper"
      general={problems.questions}
      header={
        <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
          <Field
            label="Exam name"
            placeholder="Final exam"
            value={state.examName}
            error={problems.examName}
            onChange={(event) =>
              edit({ ...state, examName: event.target.value })
            }
          />
          <Field
            label="Year"
            hint="Leave empty if unknown."
            inputMode="numeric"
            value={state.year}
            error={problems.year}
            onChange={(event) => edit({ ...state, year: event.target.value })}
          />
        </div>
      }
    >
      {blocks.map((block, index) => (
        <ReviewBlock
          key={block.id}
          name={`question ${index + 1}`}
          label="Question"
          text={block.text}
          error={problems[`questions.${index}.body`]}
          isFirst={index === 0}
          splitHelp="Click in the text where the second question starts, then press Split."
          onText={(text) => editBlock(index, { text })}
          onJoin={() => setBlocks(joinWithAbove(blocks, index, joinQuestions))}
          onSplit={(cursor) =>
            setBlocks(splitAtCursor(blocks, index, cursor, splitQuestion))
          }
          onDelete={() => setBlocks(blocks.toSpliced(index, 1))}
        >
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-[7rem_7rem_1fr]">
            <Field
              label="Number"
              value={block.number}
              error={problems[`questions.${index}.number`]}
              onChange={(event) =>
                editBlock(index, { number: event.target.value })
              }
            />
            <Field
              label="Marks"
              inputMode="decimal"
              placeholder="Unknown"
              value={block.marks}
              error={problems[`questions.${index}.marks`]}
              onChange={(event) =>
                editBlock(index, { marks: event.target.value })
              }
            />
            <div className="col-span-2 sm:col-span-1">
              <SelectField
                label="Type"
                value={block.type}
                onChange={(event) =>
                  editBlock(index, { type: event.target.value })
                }
              >
                <option value="">Unknown</option>
                {Object.entries(QUESTION_TYPES).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </SelectField>
            </div>
          </div>
        </ReviewBlock>
      ))}
    </ReviewFrame>
  );
}
