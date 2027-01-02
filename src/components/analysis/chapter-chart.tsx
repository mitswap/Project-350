import { Card } from "@/components/ui/card";
import type { Analysis } from "@/lib/analysis/analyse";
import { plural } from "@/lib/utils";

/** One bar for each chapter, in the order of the syllabus. */
export function ChapterChart({ analysis }: { analysis: Analysis }) {
  const { chapters, usesMarks, withoutMarks } = analysis;
  const longest = Math.max(...chapters.map(({ share }) => share));
  if (longest === 0) return null;
  return (
    <section aria-labelledby="chapters" className="flex flex-col gap-4">
      <h2 id="chapters" className="text-2xl font-semibold">
        Weight of each chapter
      </h2>
      <Card solid className="flex flex-col gap-4">
        <p className="text-muted">
          Part of all {usesMarks ? "marks" : "questions"} in your past papers.
          {usesMarks &&
            withoutMarks > 0 &&
            ` ${plural(withoutMarks, "question")} without printed marks ${withoutMarks === 1 ? "adds" : "add"} nothing here.`}
        </p>
        <ul className="flex flex-col gap-4">
          {chapters.map(({ id, title, share, marks, questions }) => (
            <li key={id} className="flex flex-col gap-1">
              <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="min-w-0 font-medium">{title}</span>
                <span className="text-sm text-muted tabular-nums">
                  <strong className="text-base text-text">
                    {Math.round(share * 100)}%
                  </strong>{" "}
                  {usesMarks && `${plural(marks, "mark")}, `}
                  {plural(questions, "question")}
                </span>
              </span>
              <span aria-hidden className="h-3 border-l border-control">
                <span
                  className="block h-full rounded-r-sm bg-primary"
                  style={{ width: `${(share / longest) * 100}%` }}
                />
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
