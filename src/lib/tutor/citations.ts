import { z } from "zod";

/** Real models add one of these words, also in Bangla: [Source S1], [সোর্স: S1]. */
const ID = String.raw`(?:(?:[Ss]ources?|সোর্স|উৎস|সূত্র)\s*[:：]?\s*)?S[\d০-৯]+`;
/** [S1], [S1, S3], and the brackets that some models prefer: 【S1】. */
const MARKER = new RegExp(
  String.raw`\s?[[【]\s*(${ID}(?:\s*[,;]\s*${ID})*)\s*[\]】]`,
  "g",
);

const idsIn = (list: string) =>
  [...list.matchAll(/[\d০-৯]+/g)].map(([digits]) =>
    Number(
      digits.replace(/[০-৯]/g, (one) => String("০১২৩৪৫৬৭৮৯".indexOf(one))),
    ),
  );

/** For earlier answers in a chat, whose ids mean other sources by now. */
export const withoutMarkers = (text: string) => text.replace(MARKER, "");

/** What is stored with an answer. The text of a source is never copied here. */
export const citationsSchema = z.array(
  z.object({
    n: z.number().int().positive(),
    chunk: z.string(),
    /** Null if the document belongs to a class and not to the student. */
    document: z.string().nullable(),
    title: z.string(),
    page: z.number().nullable(),
  }),
);
export type Citation = z.infer<typeof citationsSchema>[number];

/** `excerpt` is null once the document is deleted. */
export type Source = Citation & { excerpt: string | null };

export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  stopped: boolean;
  citations: Source[];
};

/** Code is never searched for math, and neither is searched for markers. */
const CODE = /(```[^]*?(?:```|$)|~~~[^]*?(?:~~~|$)|`[^`\n]*`)/;
const CODE_OR_MATH = new RegExp(
  String.raw`(${CODE.source.slice(1, -1)}|\$\$[^]*?\$\$|\$[^$\n]+\$|\\\([^]*?\\\)|\\\[[^]*?\\\])`,
);
const outside = (
  parts: RegExp,
  text: string,
  change: (part: string) => string,
) =>
  text
    .split(parts)
    .map((part, i) => (i % 2 === 0 ? change(part) : part))
    .join("");

/** The sources that an answer names. Invented ids are left out. */
export function citedSources<T extends { n: number }>(
  answer: string,
  sources: readonly T[],
) {
  const cited = new Set<number>();
  outside(CODE_OR_MATH, answer, (part) => {
    for (const [, list = ""] of part.matchAll(MARKER)) {
      for (const n of idsIn(list)) cited.add(n);
    }
    return part;
  });
  return sources.filter(({ n }) => cited.has(n));
}

export type Part = { text: string } | { cite: number };

/** Splits text at its markers. Markers without a source disappear. */
export function splitMarkers(text: string, known: readonly number[]): Part[] {
  const parts: Part[] = [];
  let from = 0;
  for (const match of text.matchAll(MARKER)) {
    if (match.index > from) parts.push({ text: text.slice(from, match.index) });
    for (const n of idsIn(match[1] ?? "")) {
      if (known.includes(n)) parts.push({ cite: n });
    }
    from = match.index + match[0].length;
  }
  if (from < text.length) parts.push({ text: text.slice(from) });
  return parts;
}

/**
 * Models write \( \) and \[ \] as well, which Markdown would turn into plain brackets.
 * Display math must stand on lines of its own.
 */
export const withMath = (answer: string) =>
  outside(CODE, answer, (part) =>
    part
      .replace(/\\\[([^]*?)\\\]/g, (_, math: string) => `$$${math.trim()}$$`)
      .replace(/\\\((.*?)\\\)/g, (_, math: string) => `$${math.trim()}$`)
      .replace(
        /^([ \t]*)\$\$([^$]+)\$\$[ \t]*$/gm,
        (_, indent: string, math: string) =>
          `\n${indent}$$\n${indent}${math.trim()}\n${indent}$$\n`,
      ),
  );

export const sourceLabel = ({
  title,
  page,
}: Pick<Citation, "title" | "page">) =>
  page === null ? title : `${title}, page ${page}`;

/** For the clipboard: numbers that can be looked up in the list below the text. */
export function asPlainText({ content, citations }: Message) {
  const known = citations.map(({ n }) => n);
  const body = outside(CODE_OR_MATH, content, (part) =>
    splitMarkers(part, known)
      .map((one) => ("text" in one ? one.text : ` [${one.cite}]`))
      .join(""),
  );
  const list = citations.map((one) => `[${one.n}] ${sourceLabel(one)}`);
  return list.length > 0 ? `${body}\n\nSources\n${list.join("\n")}` : body;
}
