import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ChapterChart } from "@/components/analysis/chapter-chart";
import { MatchingStatus } from "@/components/analysis/matching-status";
import { Results } from "@/components/analysis/results";
import { SampleNotice } from "@/components/documents/sample-notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatePanel } from "@/components/ui/state-panel";
import { analyse } from "@/lib/analysis/analyse";
import { loadSubject } from "@/lib/analysis/load";
import { USER_DAILY } from "@/lib/ai/limits";
import { requireRole } from "@/lib/auth/viewer";
import { serverClient } from "@/lib/supabase/server";
import { LOW_CONFIDENCE_BELOW } from "@/lib/topic-score";
import { plural } from "@/lib/utils";

export const metadata: Metadata = { title: "Topics and stars" };
/** Matching goes on after the response of the action that started it. */
export const maxDuration = 300;

export default async function TopicsPage({
  params,
}: PageProps<"/student/subjects/[id]/topics">) {
  const viewer = await requireRole("student");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await serverClient();
  const [data, calls] = await Promise.all([
    loadSubject(supabase, viewer.id, id),
    supabase.rpc("ai_calls_today", { p_feature: "matching" }),
  ]);
  if (!data) notFound();
  if (calls.error) throw new Error(calls.error.message);
  const analysis = analyse(data);
  const { waitingPapers, repeated, pending, questionCount } = analysis;
  const paperCount = analysis.paperCount + waitingPapers;
  const isReady = data.syllabusId !== null && paperCount > 0;

  return (
    <>
      <div className="flex flex-col items-start gap-2">
        <Button asChild variant="ghost" className="-ml-5">
          <Link href={`/student/subjects/${id}`}>← {data.name}</Link>
        </Button>
        <h1 className="text-3xl font-bold md:text-4xl">Topics and stars</h1>
        {isReady && (
          <>
            <div className="flex flex-wrap gap-2">
              <Badge>{plural(paperCount, "past paper")}</Badge>
              <Badge>{plural(questionCount, "question")}</Badge>
              {paperCount < LOW_CONFIDENCE_BELOW && (
                <Badge tone="accent">Low confidence: fewer than 3 papers</Badge>
              )}
            </div>
            <p className="max-w-prose text-muted">
              Ratings show patterns in past papers. They do not predict the
              exam.
            </p>
          </>
        )}
      </div>
      <SampleNotice />

      {!isReady ? (
        <StatePanel
          kind="empty"
          title={
            data.syllabusId
              ? "No past papers yet"
              : "No syllabus to compare with"
          }
          action={
            <Button asChild>
              <Link href={`/student/subjects/${id}`}>
                {data.syllabusId ? "Add past papers" : "Add a syllabus"}
              </Link>
            </Button>
          }
        >
          <p>
            Stars compare the questions in your past papers with the topics of
            your syllabus, so both are needed.
          </p>
        </StatePanel>
      ) : (
        <>
          {pending.length > 0 && (
            <MatchingStatus
              subjectId={id}
              pending={pending.length}
              total={questionCount}
              isRunning={data.isRunning}
              problem={data.problem}
              hasAcceptedNotice={data.hasAcceptedNotice}
              waitingPapers={waitingPapers}
              callsLeft={Math.max(0, USER_DAILY.matching - calls.data)}
            />
          )}
          {repeated.length > 0 && (
            <p className="rounded-control border border-control bg-surface p-4">
              Counted only once, because the questions are the same:{" "}
              {repeated.join(", ")}.
            </p>
          )}
          <Results
            subjectId={id}
            analysis={analysis}
            syllabus={data.topics}
            chart={<ChapterChart analysis={analysis} />}
          />
        </>
      )}
    </>
  );
}
