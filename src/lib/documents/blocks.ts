/**
 * The review editor shows a draft as a list of blocks: questions, or chapters
 * with one topic per line. These rules join and split them.
 */
export type QuestionBlock = {
  id: string;
  text: string;
  number: string;
  type: string;
  marks: string;
};
export type ChapterBlock = { id: string; text: string; title: string };
type Block = { id: string; text: string };

export const newId = () => crypto.randomUUID();

export const newQuestion = (): QuestionBlock => ({
  id: newId(),
  text: "",
  number: "",
  type: "",
  marks: "",
});
export const newChapter = (): ChapterBlock => ({
  id: newId(),
  text: "",
  title: "",
});

/** "০-৯" and "0-9" both work. Empty is unknown, anything else is NaN. */
export function toNumber(text: string): number | null {
  const plain = text
    .trim()
    .replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x9e6));
  return plain === "" ? null : Number(plain);
}

export function joinQuestions(
  above: QuestionBlock,
  below: QuestionBlock,
): QuestionBlock {
  const [first, second] = [toNumber(above.marks), toNumber(below.marks)];
  return {
    ...above,
    text: `${above.text}\n${below.text}`.trim(),
    number: above.number || below.number,
    type: above.type || below.type,
    // The marks of the whole are known only if those of both parts are.
    marks:
      first !== null && second !== null && !Number.isNaN(first + second)
        ? String(first + second)
        : "",
  };
}

export const joinChapters = (
  above: ChapterBlock,
  below: ChapterBlock,
): ChapterBlock => ({
  ...above,
  title: above.title || below.title,
  text: `${above.text}\n${below.text}`.trim(),
});

/** The second part starts at the cursor. Its number and marks are not known. */
export const splitQuestion = (
  block: QuestionBlock,
  cursor: number,
): [QuestionBlock, QuestionBlock] => [
  { ...block, text: block.text.slice(0, cursor).trim() },
  {
    ...newQuestion(),
    type: block.type,
    text: block.text.slice(cursor).trim(),
  },
];

/** Topics stay whole: the new chapter starts with the line of the cursor. */
export function splitChapter(
  block: ChapterBlock,
  cursor: number,
): [ChapterBlock, ChapterBlock] {
  const start = cursor > 0 ? block.text.lastIndexOf("\n", cursor - 1) + 1 : 0;
  return [
    { ...block, text: block.text.slice(0, start).trim() },
    { ...newChapter(), text: block.text.slice(start).trim() },
  ];
}

/** Returns null when there is nothing to join or no text on one side. */
export function joinWithAbove<B extends Block>(
  blocks: B[],
  index: number,
  join: (above: B, below: B) => B,
): B[] | null {
  const [above, below] = [blocks[index - 1], blocks[index]];
  if (!above || !below) return null;
  return blocks.toSpliced(index - 1, 2, join(above, below));
}

export function splitAtCursor<B extends Block>(
  blocks: B[],
  index: number,
  cursor: number,
  split: (block: B, cursor: number) => [B, B],
): B[] | null {
  const block = blocks[index];
  if (!block) return null;
  const parts = split(block, cursor);
  if (!parts[0].text || !parts[1].text) return null;
  return blocks.toSpliced(index, 1, ...parts);
}

export const toLines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
