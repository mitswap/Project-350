import { PAGE_BREAK } from "@/lib/documents/files";

/** About a paragraph: small enough that several fit into one request. */
const MAX_CHUNK = 900;

export type Chunk = { page: number | null; content: string };

/** Bangla letters can be stored in two ways. Search only finds the same way. */
export const normalise = (text: string) => text.normalize("NFC");

/** Cuts after lines and sentences, and inside them only if there is no other way. */
function cut(text: string) {
  const pieces = text
    .split(/(?<=\n)|(?<=[.?!।]\s)/)
    .flatMap((piece) => piece.match(new RegExp(`[^]{1,${MAX_CHUNK}}`, "g")));
  const chunks: string[] = [];
  let chunk = "";
  for (const piece of pieces) {
    if (!piece) continue;
    if (chunk && chunk.length + piece.length > MAX_CHUNK) {
      chunks.push(chunk);
      chunk = "";
    }
    chunk += piece;
  }
  chunks.push(chunk);
  return chunks.map((one) => one.toWellFormed().trim()).filter(Boolean);
}

/**
 * Splits a document for the search. A chunk never covers two pages, so its page can be
 * cited. The page is null if it is not known, as for pasted text, and never guessed.
 */
export function toChunks(text: string, pageCount: number | null): Chunk[] {
  const pages = normalise(text).split(PAGE_BREAK);
  const isKnown = pages.length === pageCount;
  return pages.flatMap((page, i) =>
    cut(page).map((content) => ({ page: isKnown ? i + 1 : null, content })),
  );
}

// Words that say nothing about the topic of a question.
const STOP_WORDS = new Set(
  `a about an and answer are as at be by can could define describe did do does example
  explain for from give has have hint how i in is it its me my of on or please quiz show
  tell than that the their them then there these they this to us was we what when where
  which who why will with write you your
  আমাকে আমি আর উদাহরণ একটি এই এবং এর ও কর করে করো কাকে কি কী কীভাবে কে কেন কোন জন্য তা থেকে দাও
  না বল বলে বলো বা বুঝিয়ে ব্যাখ্যা লেখ লেখো সহ হয় হলো`
    .split(/\s+/)
    .map(normalise),
);
const MAX_TERMS = 20;

/**
 * The beginnings of the words in a question, so that "sorting" also finds "sort" and
 * "নিউটনের" also finds "নিউটন".
 */
export function searchTerms(question: string) {
  const words =
    normalise(question)
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const terms = words
    .filter((word) => !STOP_WORDS.has(word))
    // By whole characters: half of a styled letter such as "𝐅" is not valid text.
    .map((word) => [...word])
    .map((letters) =>
      letters.slice(0, Math.max(4, letters.length - 3)).join(""),
    );
  return [...new Set(terms)].slice(0, MAX_TERMS);
}

/** "Give me an example" is about the question before it. */
export function searchText(question: string, previous: string | undefined) {
  return previous && searchTerms(question).length < 3
    ? `${question}\n${previous}`
    : question;
}
