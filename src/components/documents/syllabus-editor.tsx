"use client";

import { useState } from "react";
import { Field } from "@/components/ui/field";
import {
  joinChapters,
  joinWithAbove,
  newChapter,
  newId,
  splitAtCursor,
  splitChapter,
  toLines,
  type ChapterBlock,
} from "@/lib/documents/blocks";
import { syllabusSchema, type SyllabusDraft } from "@/lib/documents/draft";
import { ReviewBlock, ReviewFrame } from "./review-frame";
import { useReview } from "./use-review";

type State = { subjectName: string; blocks: ChapterBlock[] };

const toDraft = ({ subjectName, blocks }: State) => ({
  subjectName,
  chapters: blocks.map(({ title, text }) => ({ title, topics: toLines(text) })),
});

const fromDraft = ({ subjectName, chapters }: SyllabusDraft): State => ({
  subjectName,
  blocks: chapters.map(({ title, topics }) => ({
    id: newId(),
    title,
    text: topics.join("\n"),
  })),
});

export function SyllabusEditor({
  documentId,
  draft,
}: {
  documentId: string;
  draft: SyllabusDraft;
}) {
  const [initial] = useState(() => fromDraft(draft));
  const review = useReview({
    documentId,
    initial,
    toDraft,
    schema: syllabusSchema,
  });
  const { state, edit, change } = review;
  const { blocks } = state;
  const problems = review.result?.fields ?? {};
  const setBlocks = (next: ChapterBlock[] | null) => {
    if (next) change({ ...state, blocks: next });
    return next !== null;
  };
  const editBlock = (index: number, changes: Partial<ChapterBlock>) =>
    edit({
      ...state,
      blocks: blocks.map((block, i) =>
        i === index ? { ...block, ...changes } : block,
      ),
    });

  return (
    <ReviewFrame
      review={review}
      count={`Chapters (${blocks.length})`}
      add="Add a chapter"
      onAdd={() => setBlocks([...blocks, newChapter()])}
      submit="Save this syllabus"
      general={problems.chapters}
      header={
        <Field
          label="Subject name"
          value={state.subjectName}
          error={problems.subjectName}
          onChange={(event) =>
            edit({ ...state, subjectName: event.target.value })
          }
        />
      }
    >
      {blocks.map((block, index) => (
        <ReviewBlock
          key={block.id}
          name={`chapter ${index + 1}`}
          label="Topics"
          hint="One topic on each line. Start a new line to split a topic, or join two lines to merge them."
          text={block.text}
          error={problems[`chapters.${index}.topics`]}
          isFirst={index === 0}
          splitHelp="Click on the topic that starts the second chapter, then press Split."
          onText={(text) => editBlock(index, { text })}
          onJoin={() => setBlocks(joinWithAbove(blocks, index, joinChapters))}
          onSplit={(cursor) =>
            setBlocks(splitAtCursor(blocks, index, cursor, splitChapter))
          }
          onDelete={() => setBlocks(blocks.toSpliced(index, 1))}
        >
          <Field
            label="Chapter"
            value={block.title}
            error={problems[`chapters.${index}.title`]}
            onChange={(event) =>
              editBlock(index, { title: event.target.value })
            }
          />
        </ReviewBlock>
      ))}
    </ReviewFrame>
  );
}
