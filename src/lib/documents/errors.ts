import type { AiErrorCode } from "@/lib/ai/errors";

type Problem = { title: string; help: string; canRetry: boolean };

const TRY_ANOTHER = "Delete it and upload another file.";

/** Every reason for a failed document, in words that help the student. */
export const PROBLEMS = {
  empty: {
    title: "This file is empty",
    help: "It has no content. Choose another file.",
    canRetry: false,
  },
  wrong_type: {
    title: "This type of file does not work",
    help: "Use a PDF, JPG, PNG or WebP file. Renaming a file does not change its type.",
    canRetry: false,
  },
  too_large: {
    title: "This file is too large",
    help: "The limit is 10 MB. Compress it, or take a smaller photo.",
    canRetry: false,
  },
  corrupt: {
    title: "This file is damaged",
    help: "It cannot be opened. Export or scan it again, then upload the new file.",
    canRetry: false,
  },
  password: {
    title: "This PDF has a password",
    help: "Save a copy without a password, then upload the copy.",
    canRetry: false,
  },
  too_many_pages: {
    title: "This PDF has too many pages",
    help: "The limit is 40 pages. Upload only the pages you need.",
    canRetry: false,
  },
  too_many_scans: {
    title: "This scan has too many pages",
    help: "Scans can have 5 pages. Upload only the pages you need, or a PDF whose text you can select.",
    canRetry: false,
  },
  too_long: {
    title: "This text is too long",
    help: "Upload it in smaller parts, for example one exam at a time.",
    canRetry: false,
  },
  missing_file: {
    title: "The file is gone",
    help: `It is no longer in storage. ${TRY_ANOTHER}`,
    canRetry: false,
  },
  nothing_found: {
    title: "Nothing was found in this file",
    help: "Check that it is the right file and easy to read. A sharper photo often helps.",
    canRetry: true,
  },
  ai_busy: {
    title: "AI is busy",
    help: "Your file is safe. Try again in a few minutes.",
    canRetry: true,
  },
  ai_user_quota: {
    title: "You have used today's AI readings",
    help: "Your file is safe. Try again tomorrow.",
    canRetry: true,
  },
  ai_app_quota: {
    title: "EasyPrep has used today's free AI",
    help: "Your file is safe. Try again tomorrow.",
    canRetry: true,
  },
  ai_invalid: {
    title: "AI could not read this file properly",
    help: "Try again, or use a clearer copy.",
    canRetry: true,
  },
  ai_too_large: {
    title: "This is too long for the free AI",
    help: "Upload it in smaller parts, for example one exam at a time.",
    canRetry: false,
  },
  crashed: {
    title: "Reading this file kept stopping",
    help: "It may be unusually complex. Try again, or upload a simpler copy, such as a photo.",
    canRetry: true,
  },
  unknown: {
    title: "Something went wrong",
    help: "Your file is safe. Try again.",
    canRetry: true,
  },
} satisfies Record<string, Problem> & Record<AiErrorCode, Problem>;

export type ProblemCode = keyof typeof PROBLEMS;

export const problemFor = (code: string | null): Problem =>
  code && Object.hasOwn(PROBLEMS, code)
    ? PROBLEMS[code as ProblemCode]
    : PROBLEMS.unknown;

export class DocumentError extends Error {
  constructor(readonly code: ProblemCode) {
    super(code);
    this.name = "DocumentError";
  }
}
