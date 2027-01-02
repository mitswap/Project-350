import { Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AddSection, UploadLimits } from "@/components/documents/add-section";
import { DeleteSubjectButton } from "@/components/documents/document-buttons";
import { DocumentList } from "@/components/documents/document-list";
import { SampleNotice } from "@/components/documents/sample-notice";
import { NewChatButton } from "@/components/tutor/new-chat-button";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Disclosure } from "@/components/ui/disclosure";
import { Message } from "@/components/ui/message";
import { StatePanel } from "@/components/ui/state-panel";
import { requireRole } from "@/lib/auth/viewer";
import { getSubject, getUploadState } from "@/lib/documents/queries";
import { plural } from "@/lib/utils";

export const metadata: Metadata = { title: "Subject" };
export const maxDuration = 300;

const KINDS = {
  paper: "Question paper",
  syllabus: "Syllabus",
  material: "Notes",
};

const SAVED: Record<string, string> = {
  paper: "The paper is saved.",
  syllabus: "The syllabus is saved.",
};

export default async function SubjectPage({
  params,
  searchParams,
}: PageProps<"/student/subjects/[id]">) {
  const viewer = await requireRole("student");
  const { id } = await params;
  const { saved } = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const [found, state] = await Promise.all([
    getSubject(viewer.id, id),
    getUploadState(viewer.id),
  ]);
  if (!found) notFound();
  const { subject, documents, papers, syllabi } = found;

  const paperOf = new Map(papers.map((paper) => [paper.document_id, paper]));
  const syllabusOf = new Map(syllabi.map((one) => [one.document_id, one]));
  const latest = syllabi[0]?.version;

  const listed = documents.map((document) => {
    const paper = paperOf.get(document.id);
    const syllabus = syllabusOf.get(document.id);
    let title = document.file_name;
    let detail = KINDS[document.kind];
    if (paper) {
      title = [paper.exam_name, paper.year].filter(Boolean).join(" ") || title;
      detail = `${plural(paper.extracted_questions[0]?.count ?? 0, "question")}, ${paper.year ?? "year unknown"}`;
    } else if (syllabus) {
      const topics = syllabus.chapters.reduce(
        (sum, chapter) => sum + (chapter.topics[0]?.count ?? 0),
        0,
      );
      detail = `${syllabus.version === latest ? "In use" : "Older version"}: ${plural(syllabus.chapters.length, "chapter")}, ${plural(topics, "topic")}`;
    }
    return { ...document, title, detail };
  });
  const syllabusDocuments = listed.filter(({ kind }) => kind === "syllabus");
  const paperDocuments = listed.filter(({ kind }) => kind === "paper");

  const noteDocuments = listed.filter(({ kind }) => kind === "material");
  const canAsk = documents.some(({ status }) => status === "ready");

  return (
    <>
      <div className="flex flex-col items-start gap-1">
        <Button asChild variant="ghost" className="-ml-5">
          <Link href="/student">← My subjects</Link>
        </Button>
        <h1 className="max-w-full text-3xl font-bold md:text-4xl">
          {subject.name}
        </h1>
      </div>
      {typeof saved === "string" && SAVED[saved] && (
        <Message kind="success">{SAVED[saved]}</Message>
      )}
      <SampleNotice />
      {syllabi.length > 0 && papers.length > 0 && (
        <Card solid className="flex flex-wrap items-center gap-4">
          <div className="min-w-0 flex-1 basis-56">
            <h2 className="text-2xl font-semibold">Topics and stars</h2>
            <p className="text-muted">
              See which topics come up most in{" "}
              {plural(papers.length, "past paper")}.
            </p>
          </div>
          <Button asChild>
            <Link href={`/student/subjects/${id}/topics`}>
              <Star aria-hidden /> See my topics
            </Link>
          </Button>
        </Card>
      )}

      {canAsk && (
        <Card solid className="flex flex-wrap items-center gap-4">
          <div className="min-w-0 flex-1 basis-56">
            <h2 className="text-2xl font-semibold">AI tutor</h2>
            <p className="text-muted">
              Ask about this subject. Answers name the file they come from.
            </p>
          </div>
          <NewChatButton subjectId={id} />
        </Card>
      )}

      <section aria-labelledby="syllabus" className="flex flex-col gap-4">
        <h2 id="syllabus" className="text-2xl font-semibold">
          Syllabus
        </h2>
        {syllabusDocuments.length > 0 ? (
          <>
            <DocumentList documents={syllabusDocuments} />
            <Disclosure
              summary={
                <span className="font-semibold">Replace the syllabus</span>
              }
            >
              <AddSection state={state} subjectId={id} kind="syllabus" />
            </Disclosure>
          </>
        ) : (
          <AddSection state={state} subjectId={id} kind="syllabus" />
        )}
      </section>

      <section aria-labelledby="papers" className="flex flex-col gap-4">
        <h2 id="papers" className="text-2xl font-semibold">
          Past papers
        </h2>
        {paperDocuments.length > 0 ? (
          <DocumentList documents={paperDocuments} />
        ) : (
          <StatePanel kind="empty" title="No papers yet">
            <p>Add at least three past papers for a useful comparison.</p>
          </StatePanel>
        )}
        {(state.hasAcceptedNotice || syllabusDocuments.length > 0) && (
          <AddSection state={state} subjectId={id} kind="paper" />
        )}
      </section>

      <section aria-labelledby="notes" className="flex flex-col gap-4">
        <div>
          <h2 id="notes" className="text-2xl font-semibold">
            Notes
          </h2>
          <p className="text-muted">
            For the tutor only. Notes do not change any stars.
          </p>
        </div>
        {noteDocuments.length > 0 && <DocumentList documents={noteDocuments} />}
        {state.hasAcceptedNotice ? (
          <AddSection state={state} subjectId={id} kind="material" />
        ) : (
          <p>Accept the notice about AI above to add notes.</p>
        )}
        <UploadLimits {...state} />
      </section>

      <Disclosure
        summary={<h2 className="text-lg font-semibold">Delete subject</h2>}
      >
        <DeleteSubjectButton id={id} />
      </Disclosure>
    </>
  );
}
