import { setTimeout as wait } from "node:timers/promises";
import sharp from "sharp";
import { ModelError } from "./errors";
import type { Answer } from "./models";
import type { Task, TaskInput } from "./tasks";

const SCAN_TEXT = `CSE 2101 Data Structures, Final Examination 2022
1. (a) Define a stack. [2]
   (b) Convert the infix expression A + B * C to postfix. [5]
2. Explain merge sort with an example. [10]`;

const BANGLA_SCAN_TEXT = `বার্ষিক পরীক্ষা ২০২৪
১। (ক) নিউটনের গতির দ্বিতীয় সূত্রটি লেখ। [২]
   (খ) ভরবেগের সংরক্ষণ সূত্র ব্যাখ্যা কর। [৮]`;

/** A mock cannot read. The Bangla sample is the only one on Letter paper. */
async function isBanglaSample({ file }: TaskInput) {
  if (!file) return false;
  const { width, height } = await sharp(file.bytes).metadata();
  return Math.abs(height / width - 11 / 8.5) < 0.01;
}

const PAPER = {
  examName: "Final Examination",
  year: 2023,
  questions: [
    {
      number: "1(a)",
      text: "Define a stack.",
      type: "short",
      marks: 2,
    },
    {
      number: "1(b)",
      text: "Convert the infix expression A + B * C to postfix.",
      type: "short",
      marks: 5,
    },
    {
      number: "2",
      text: "Explain merge sort with an example.",
      type: "broad",
      marks: null,
    },
  ],
};

const BANGLA_PAPER = {
  examName: "বার্ষিক পরীক্ষা",
  year: 2024,
  questions: [
    {
      number: "১(ক)",
      text: "নিউটনের গতির দ্বিতীয় সূত্রটি লেখ।",
      type: "short",
      marks: 2,
    },
    {
      number: "১(খ)",
      text: "ভরবেগের সংরক্ষণ সূত্র ব্যাখ্যা কর।",
      type: "broad",
      marks: 8,
    },
  ],
};

const SYLLABUS = {
  subject: "Data Structures",
  chapters: [
    {
      title: "Linear structures",
      topics: ["Arrays and linked lists", "Stacks and queues"],
    },
    { title: "Sorting", topics: ["Merge sort", "Quicksort"] },
  ],
};

const BANGLA_SYLLABUS = {
  subject: "পদার্থবিজ্ঞান",
  chapters: [
    { title: "গতিবিদ্যা", topics: ["নিউটনের সূত্র", "ভরবেগ"] },
    { title: "তাপ", topics: ["তাপগতিবিদ্যার প্রথম সূত্র"] },
  ],
};

/**
 * Fixed answers for tests and AI_MODE=mock. These words in the text make it fail
 * like a real model: [mock:busy], [mock:malformed] and [mock:nothing].
 */
export async function mockCall(
  task: Task,
  input: TaskInput,
  signal: AbortSignal,
): Promise<Answer> {
  const { text = "" } = input;
  await wait(300, undefined, { signal });
  const answer = (data: unknown) => ({
    data,
    inputTokens: Math.ceil(text.length / 4),
    outputTokens: 100,
  });
  if (text.includes("[mock:busy]")) throw new ModelError("retryable", "Mock");
  if (text.includes("[mock:malformed]")) {
    return answer({ questions: "<script>alert(1)</script>", chapters: 7 });
  }
  const nothing = text.includes("[mock:nothing]");
  const bangla = /\p{Script=Bengali}/u.test(text);
  switch (task.name) {
    case "transcribe":
      return answer({
        text: (await isBanglaSample(input)) ? BANGLA_SCAN_TEXT : SCAN_TEXT,
      });
    case "syllabus":
      if (nothing) return answer({ subject: null, chapters: [] });
      return answer(bangla ? BANGLA_SYLLABUS : SYLLABUS);
    case "paper":
      if (nothing) {
        return answer({ examName: null, year: null, questions: [] });
      }
      return answer(bangla ? BANGLA_PAPER : PAPER);
    default:
      throw new Error(`No mock answer for ${task.name}`);
  }
}
