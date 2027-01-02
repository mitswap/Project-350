import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PrintButton } from "@/components/analysis/print-button";
import { SampleNotice } from "@/components/documents/sample-notice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StarRating } from "@/components/ui/star-rating";
import { StatePanel } from "@/components/ui/state-panel";
import { analyse, mustStudy } from "@/lib/analysis/analyse";
import { loadSubject } from "@/lib/analysis/load";
import { requireRole } from "@/lib/auth/viewer";
import { serverClient } from "@/lib/supabase/server";
import { plural } from "@/lib/utils";

export const metadata: Metadata = { title: "Must-study list" };

export default async function MustStudyPage({
  params,
}: PageProps<"/student/subjects/[id]/topics/must-study">) {
  const viewer = await requireRole("student");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const data = await loadSubject(await serverClient(), viewer.id, id);
  if (!data) notFound();
  const { topics, paperCount, usesMarks, lowConfidence, pending, toCheck } =
    analyse(data);
  const list = mustStudy(topics);
  const left = topics.length - list.length;
  const uncounted = pending.length + toCheck.length;

  return (
    <>
      <div className="flex flex-col items-start gap-2">
        <Button asChild variant="ghost" className="-ml-5 print:hidden">
          <Link href={`/student/subjects/${id}/topics`}>
            ← Topics and stars
          </Link>
        </Button>
        <h1 className="text-3xl font-bold md:text-4xl">Must-study list</h1>
        <p className="text-xl font-semibold">{data.name}</p>
      </div>
      <SampleNotice />
      {list.length === 0 ? (
        <StatePanel kind="empty" title="No rated topics yet">
          <p>
            The list fills itself when questions from your past papers are
            matched to your syllabus.
          </p>
        </StatePanel>
      ) : (
        <>
          <p className="max-w-prose text-muted">
            From {plural(paperCount, "past paper")}, highest rating first.
            {lowConfidence && " Low confidence: fewer than 3 papers."}
            {uncounted > 0 &&
              ` Not counted yet: ${plural(uncounted, "question")}.`}{" "}
            Ratings show patterns in past papers. They do not predict the exam.
          </p>
          <PrintButton />
          <Card solid className="p-0 print:border-0">
            <ol>
              {list.map((topic) => (
                <li
                  key={topic.id}
                  className="flex break-inside-avoid items-start gap-4 border-line p-4 not-last:border-b"
                >
                  {/* To tick with a pen. */}
                  <span
                    aria-hidden
                    className="mt-1 hidden size-5 shrink-0 rounded-sm border-2 border-control print:block"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-semibold">
                      {topic.title}
                    </span>
                    <span className="block text-sm text-muted">
                      {topic.chapter}. In {topic.paperCount} of{" "}
                      {plural(paperCount, "paper")}
                      {usesMarks && `, ${plural(topic.totalMarks, "mark")}`}
                    </span>
                  </span>
                  <StarRating stars={topic.stars} className="mt-1" />
                </li>
              ))}
            </ol>
          </Card>
          {left > 0 && (
            <p className="text-sm text-muted">
              Left out: {plural(left, "topic")} with fewer stars or not seen
              yet.
            </p>
          )}
        </>
      )}
    </>
  );
}
