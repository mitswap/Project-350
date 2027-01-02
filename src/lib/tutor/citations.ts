import { z } from "zod";

/** [S1], [S1, S3], and the brackets that some models prefer: 【S1】, (S1). */
const MARKER = /\s?[[【(](S\d+(?:\s*[,;]\s*S\d+)*)[\]】)]/g;

const idsIn = (list: string) =>
  [...list.matchAll(/\d+/g)].map(([digits]) => Number(digits));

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

export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  stopped: boolean;
  /** `excerpt` is null once the document is deleted. */
  citations: (Citation & { excerpt: string | null })[];
};

/** Code is never searched for markers or math. */
const CODE = /(```[^]*?(?:```|$)|~~~[^]*?(?:~~~|$)|`[^`\n]*`)/;
const outsideCode = (text: string, change: (part: string) => string) =>
  text
    .split(CODE)
    .map((part, i) => (i % 2 === 0 ? change(part) : part))
    .join("");

/** The sources that an answer names, if they exist. Invented ids are left out. */
export function citedNumbers(answer: string, sourceCount: number) {
  const cited = new Set<number>();
  outsideCode(answer, (part) => {
    for (const [, list = ""] of part.matchAll(MARKER)) {
      for (const n of idsIn(list)) if (n >= 1 && n <= sourceCount) cited.add(n);
    }
    return part;
  });
  return [...cited].sort((a, b) => a - b);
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
  outsideCode(answer, (part) =>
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
  const body = outsideCode(content, (part) =>
    splitMarkers(part, known)
      .map((one) => ("text" in one ? one.text : ` [${one.cite}]`))
      .join(""),
  );
  const list = citations.map((one) => `[${one.n}] ${sourceLabel(one)}`);
  return list.length > 0 ? `${body}\n\nSources\n${list.join("\n")}` : body;
}
