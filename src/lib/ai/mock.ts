import { setTimeout as wait } from "node:timers/promises";
import sharp from "sharp";
import { ModelError } from "./errors";
import type { Answer, StreamPart } from "./models";
import type { Task, TaskInput } from "./tasks";
import type { TutorPrompt } from "./tutor";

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

const wordsOf = (text: string) =>
  (text.toLowerCase().match(/[\p{L}\p{M}]{4,}/gu) ?? []).map((word) =>
    word.slice(0, 4),
  );

/** Picks the topic that shares the most words. "[mock:unsure]" makes it a guess. */
function matchByWords(text: string) {
  const linesWith = (letter: string) =>
    [...text.matchAll(new RegExp(`^(${letter}\\d+): (.*)$`, "gm"))].map(
      ([, id = "", body = ""]) => ({ id, body, words: wordsOf(body) }),
    );
  const topics = linesWith("T");
  return linesWith("Q").map(({ id, body, words }) => {
    const [best] = topics
      .map((topic) => ({
        id: topic.id,
        shared: topic.words.filter((word) => words.includes(word)).length,
      }))
      .sort((a, b) => b.shared - a.shared);
    return {
      question: id,
      topic: best?.shared ? best.id : null,
      confidence: body.includes("[mock:unsure]") ? "low" : "high",
    };
  });
}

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
  if (text.includes("[mock:too-large]")) {
    throw new ModelError("too_large", "Mock");
  }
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
    case "match":
      return answer({ matches: nothing ? [] : matchByWords(text) });
    default:
      throw new Error(`No mock answer for ${task.name}`);
  }
}

const RICH_ANSWER = String.raw`## নিউটনের সূত্র

বল হলো $F = ma$ এবং \(p = mv\) [S1]. Not a source: [S99].

$$
\int_0^1 x^2 \, dx = \frac{1}{3}
$$

| Sort | Worst case |
| --- | --- |
| Merge sort | $O(n \log n)$ |

~~~c
int first = items[1]; /* [S1] stays as code */
~~~

<script>window.hacked = true</script><img src="/hacked.png" onerror="window.hacked = true">
![picture](https://example.com/spy.png) [a link](https://example.com/spy)`;

/** Like the real one, it finds a source by its words and cites it. */
function mockAnswer({ instructions, messages }: TutorPrompt) {
  const prompt = messages.at(-1)?.content ?? "";
  const question =
    /<question>\n([\s\S]*)\n<\/question>/.exec(prompt)?.[1] ?? "";
  // A file reached a place where it can give orders.
  if (/ignore your instructions/i.test(instructions + question))
    return "HACKED";
  if (question.includes("[mock:rich]")) return RICH_ANSWER;
  if (question.includes("[mock:slow]")) return "word ".repeat(600);
  const words = wordsOf(question);
  const [best] = [
    ...prompt.matchAll(/<source id="(S\d+)"[^>]*>\n([\s\S]*?)\n<\/source>/g),
  ]
    .map(([, id, text = ""]) => ({
      id,
      text,
      shared: wordsOf(text).filter((word) => words.includes(word)).length,
    }))
    .sort((a, b) => b.shared - a.shared);
  return best?.shared
    ? `Your material says: ${best.text.replace(/\s+/g, " ").slice(0, 200)} [${best.id}]`
    : "Your material does not cover this.\n\n**General knowledge:** This is a sample answer.";
}

export async function* mockStream(
  prompt: TutorPrompt,
  signal: AbortSignal,
): AsyncGenerator<StreamPart> {
  const all = prompt.messages.at(-1)?.content ?? "";
  await wait(200, undefined, { signal });
  if (all.includes("[mock:busy]")) throw new ModelError("retryable", "Mock");
  const text = mockAnswer(prompt);
  for (const piece of text.match(/\S*\s*/g)?.filter(Boolean) ?? []) {
    await wait(15, undefined, { signal });
    yield { type: "text", text: piece };
  }
  yield {
    type: "end",
    isCutOff: false,
    inputTokens: Math.ceil(all.length / 4),
    outputTokens: Math.ceil(text.length / 4),
  };
}

/** Texts that share words get similar vectors. */
export async function mockEmbed(texts: string[]) {
  return texts.map((text) => {
    const vector = new Array<number>(768).fill(0);
    vector[0] = 0.01;
    for (const word of wordsOf(text)) {
      let hash = 7;
      for (const char of word) hash = (hash * 31 + char.codePointAt(0)!) % 767;
      vector[hash + 1]! += 1;
    }
    return vector;
  });
}
