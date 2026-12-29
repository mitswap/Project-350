import { z } from "zod";
import type { Database } from "@/lib/supabase/database.types";

/** What the student reviews. The limits are the same as in the database. */

type QuestionType = Database["public"]["Enums"]["question_type"];
export const QUESTION_TYPES = {
  mcq: "Multiple choice",
  short: "Short",
  broad: "Broad",
  true_false: "True or false",
  fill_blank: "Fill in the blank",
  scenario: "Scenario",
} satisfies Record<QuestionType, string>;
const typeNames = Object.keys(QUESTION_TYPES) as [
  QuestionType,
  ...QuestionType[],
];

const FIRST_YEAR = 1950;
const LAST_YEAR = 2100;
const MAX_MARKS = 1000;
const NUL = /\0/g;

const line = (max: number, missing: string) =>
  z
    .string()
    .transform((text) => text.replace(NUL, "").replace(/\s+/g, " ").trim())
    .pipe(
      z.string().min(1, missing).max(max, `Use ${max} characters or fewer.`),
    );
const optionalLine = (max: number) =>
  z
    .string()
    .nullable()
    .transform((text) => text?.replace(NUL, "").trim() || null)
    .pipe(z.string().max(max, `Use ${max} characters or fewer.`).nullable());

export const paperSchema = z.object({
  examName: optionalLine(200),
  year: z
    .number("Use a year such as 2024.")
    .int("Use a year such as 2024.")
    .min(FIRST_YEAR, "Use a year from 1950 to 2100.")
    .max(LAST_YEAR, "Use a year from 1950 to 2100.")
    .nullable(),
  questions: z
    .array(
      z.object({
        number: optionalLine(20),
        body: z
          .string()
          .transform((text) => text.replace(NUL, "").trim())
          .pipe(
            z
              .string()
              .min(1, "Write the question, or delete it.")
              .max(10_000, "Use 10000 characters or fewer."),
          ),
        type: z.enum(typeNames).nullable(),
        marks: z
          .number("Marks must be a number.")
          .min(0, "Marks cannot be negative.")
          .max(MAX_MARKS, "Use 1000 or fewer.")
          .transform((marks) => Math.round(marks * 100) / 100)
          .nullable(),
      }),
    )
    .min(1, "Add at least one question.")
    .max(500, "A paper can have at most 500 questions."),
});

export const syllabusSchema = z.object({
  subjectName: line(120, "Name the subject."),
  chapters: z
    .array(
      z.object({
        title: line(200, "Name the chapter."),
        topics: z
          .array(line(200, "Write the topic."))
          .min(1, "Add at least one topic.")
          .max(200, "Use 200 topics or fewer."),
      }),
    )
    .min(1, "Add at least one chapter.")
    .max(100, "Use 100 chapters or fewer."),
});

export type PaperDraft = z.output<typeof paperSchema>;
export type SyllabusDraft = z.output<typeof syllabusSchema>;

const looseNumber = z
  .number()
  .or(z.nan())
  .nullable()
  // "5 marks" is not a number yet. It must not stop the rest from being saved.
  .transform((value) => (Number.isNaN(value) ? null : value));

/**
 * A saved draft may be unfinished: a name can still be missing. It only needs the
 * right shape. Everything else is checked when the student saves the result.
 */
export const looseSyllabusSchema = z.object({
  subjectName: z.string().max(1000),
  chapters: z
    .array(
      z.object({
        title: z.string().max(1000),
        topics: z.array(z.string().max(5000)).max(1000),
      }),
    )
    .max(500),
});
export const loosePaperSchema = z.object({
  examName: z.string().max(1000).nullable(),
  year: looseNumber,
  questions: z
    .array(
      z.object({
        number: z.string().max(1000).nullable(),
        body: z.string().max(60_000),
        type: z.enum(typeNames).nullable(),
        marks: looseNumber,
      }),
    )
    .max(1000),
});

const cut = (text: string | null, max: number) =>
  text
    ?.replace(NUL, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .toWellFormed() || null;

const BANGLA_ZERO = "০".charCodeAt(0);
const westernDigits = (text: string) =>
  text.replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - BANGLA_ZERO));

/**
 * Makes an AI answer safe to review. A year that is not in the text was invented,
 * so it becomes unknown, like every value that cannot be true.
 */
export function paperFromAi(
  answer: {
    examName: string | null;
    year: number | null;
    questions: {
      number: string | null;
      text: string;
      type: QuestionType | null;
      marks: number | null;
    }[];
  },
  source: string,
): PaperDraft {
  const { year } = answer;
  const isPrinted =
    year !== null &&
    Number.isInteger(year) &&
    year >= FIRST_YEAR &&
    year <= LAST_YEAR &&
    new RegExp(`(?<!\\d)${year}(?!\\d)`).test(westernDigits(source));
  return {
    examName: cut(answer.examName, 200),
    year: isPrinted ? year : null,
    questions: answer.questions
      .slice(0, 500)
      .map(({ number, text, type, marks }) => ({
        number: cut(number, 20),
        body: text.replace(NUL, "").trim().slice(0, 10_000).toWellFormed(),
        type,
        marks:
          marks !== null && marks >= 0 && marks <= MAX_MARKS ? marks : null,
      }))
      .filter(({ body }) => body),
  };
}

export function syllabusFromAi(
  answer: {
    subject: string | null;
    chapters: { title: string; topics: string[] }[];
  },
  subjectName: string | null,
): SyllabusDraft {
  return {
    // The student's own name for the subject wins.
    subjectName: subjectName ?? cut(answer.subject, 120) ?? "",
    chapters: answer.chapters
      .slice(0, 100)
      .map(({ title, topics }) => ({
        title: cut(title, 200) ?? "",
        topics: topics
          .slice(0, 200)
          .map((topic) => cut(topic, 200))
          .filter((topic) => topic !== null),
      }))
      .filter(({ title, topics }) => title || topics.length > 0),
  };
}

/** The first problem of each field, by path: "questions.3.body". */
export function draftProblems(error: z.ZodError): Record<string, string> {
  const problems: Record<string, string> = {};
  for (const { path, message } of error.issues) {
    // Topics share one text box, so their problems belong to the chapter.
    const field = path[2] === "topics" ? path.slice(0, 3) : path;
    problems[field.join(".")] ??= message;
  }
  return problems;
}
