import Link from "next/link";
import type { ReactNode } from "react";
import type { Source } from "@/lib/analysis/analyse";
import { plural } from "@/lib/utils";

/** One real question, with the paper it comes from. */
export function QuestionItem({
  question,
  children,
}: {
  question: Source;
  children: ReactNode;
}) {
  const { paper, documentId, number, body, marks } = question;
  return (
    <div className="flex flex-col gap-1">
      <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
        {documentId ? (
          <Link
            href={`/student/documents/${documentId}`}
            className="inline-flex min-h-11 items-center font-semibold text-text underline underline-offset-4"
          >
            {paper}
          </Link>
        ) : (
          <span className="font-semibold text-text">{paper}</span>
        )}
        <span>{marks === null ? "Marks unknown" : plural(marks, "mark")}</span>
      </p>
      <p className="mb-2 whitespace-pre-line">
        {number && <strong>{number} </strong>}
        {body}
      </p>
      {children}
    </div>
  );
}
