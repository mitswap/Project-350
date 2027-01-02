import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { z } from "zod";
import {
  ByHandButton,
  DeleteDocumentButton,
  DeleteFileButton,
  RetryButton,
} from "@/components/documents/document-buttons";
import { PaperEditor } from "@/components/documents/paper-editor";
import { Progress } from "@/components/documents/progress";
import { SampleNotice } from "@/components/documents/sample-notice";
import { StatusBadge } from "@/components/documents/status-badge";
import { SyllabusEditor } from "@/components/documents/syllabus-editor";
import { NewChatButton } from "@/components/tutor/new-chat-button";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Message } from "@/components/ui/message";
import { StatePanel } from "@/components/ui/state-panel";
import { requireRole } from "@/lib/auth/viewer";
import {
  loosePaperSchema,
  looseSyllabusSchema,
  QUESTION_TYPES,
} from "@/lib/documents/draft";
import { problemFor } from "@/lib/documents/errors";
import { PAGE_BREAK } from "@/lib/documents/files";
import {
  getDocument,
  getNotes,
  getSavedPaper,
  getSavedSyllabus,
} from "@/lib/documents/queries";
import { plural } from "@/lib/utils";

export const metadata: Metadata = { title: "Document" };
export const maxDuration = 300;

const DELETE = {
  paper: {
    label: "Delete paper",
    what: "this paper, its questions and its file",
  },
  syllabus: {
    label: "Delete syllabus",
    what: "this syllabus, its topics and its file",
  },
  material: { label: "Delete notes", what: "these notes and their file" },
};

type StoredDocument = NonNullable<Awaited<ReturnType<typeof getDocument>>>;

export default async function DocumentPage({
  params,
}: PageProps<"/student/documents/[id]">) {
  const viewer = await requireRole("student");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const document = await getDocument(viewer.id, id);
  if (!document) notFound();
  const { subject_id: subjectId, subjects: subject, status } = document;

  return (
    <>
      <div className="flex flex-col items-start gap-3">
        <Button asChild variant="ghost" className="-ml-5">
          <Link
            href={subjectId ? `/student/subjects/${subjectId}` : "/student"}
          >
            ← {subject?.name ?? "My subjects"}
          </Link>
        </Button>
        <h1 className="max-w-full text-2xl font-bold wrap-anywhere md:text-3xl">
          {document.file_name}
        </h1>
        <StatusBadge status={status} />
      </div>
      {status !== "failed" && <SampleNotice />}
      {/* Pasted and typed documents have no type: they never had a file. */}
      {status === "ready" && !document.storage_path && document.mime_type && (
        <Message kind="success">
          The file is deleted. Everything you saved from it is still here.
        </Message>
      )}
      <Body document={document} userId={viewer.id} />
      {status !== "failed" && (
        <div className="flex flex-wrap gap-3">
          {status === "ready" && document.storage_path && (
            <DeleteFileButton id={id} />
          )}
          <DeleteDocumentButton id={id} {...DELETE[document.kind]} />
        </div>
      )}
    </>
  );
}

function Body({
  document,
  userId,
}: {
  document: StoredDocument;
  userId: string;
}): ReactNode {
  const { id, kind, status, draft } = document;
  switch (status) {
    case "uploaded":
    case "extracting":
    case "structuring":
      return (
        <Progress
          id={id}
          status={status}
          isStalled={document.isStalled}
          isNotes={kind === "material"}
        />
      );
    case "failed": {
      const { title, help, canRetry } = problemFor(document.error_code);
      return (
        <StatePanel
          kind="error"
          title={title}
          action={
            <div className="flex flex-wrap justify-center gap-3">
              {canRetry && <RetryButton id={id} />}
              {kind !== "material" && <ByHandButton id={id} />}
              <DeleteDocumentButton id={id} label="Delete" what="this file" />
            </div>
          }
        >
          <p>{help}</p>
        </StatePanel>
      );
    }
    case "review": {
      const intro = (
        <p className="max-w-prose">
          Check this against your {kind === "paper" ? "paper" : "syllabus"}: AI
          makes mistakes. Your ratings will be built on what you save here.
        </p>
      );
      if (kind === "paper") {
        const parsed = loosePaperSchema.safeParse(draft);
        if (!parsed.success) return <BrokenDraft id={id} />;
        return (
          <>
            {intro}
            <PaperEditor documentId={id} draft={parsed.data} />
          </>
        );
      }
      const parsed = looseSyllabusSchema.safeParse(draft);
      if (!parsed.success) return <BrokenDraft id={id} />;
      return (
        <>
          {intro}
          <SyllabusEditor documentId={id} draft={parsed.data} />
        </>
      );
    }
    case "ready":
      if (kind === "material") {
        return <SavedNotes userId={userId} document={document} />;
      }
      return kind === "paper" ? (
        <SavedPaper userId={userId} documentId={id} />
      ) : (
        <SavedSyllabus userId={userId} documentId={id} />
      );
  }
}

const BrokenDraft = ({ id }: { id: string }) => (
  <StatePanel
    kind="error"
    title="This draft cannot be opened"
    action={<DeleteDocumentButton id={id} label="Delete" what="this draft" />}
  >
    <p>Delete it and upload the file again.</p>
  </StatePanel>
);

const Missing = () => (
  <StatePanel kind="empty" title="Nothing is saved here">
    <p>Delete this document and upload it again.</p>
  </StatePanel>
);

type Saved = { userId: string; documentId: string };

async function SavedNotes({
  userId,
  document,
}: {
  userId: string;
  document: StoredDocument;
}) {
  const text = await getNotes(userId, document.id);
  return (
    <>
      <p className="max-w-prose">
        The tutor can use these notes. This is the text it reads: if something
        is missing here, the tutor does not know it either.
      </p>
      {document.subject_id && <NewChatButton subjectId={document.subject_id} />}
      <Card solid>
        <p className="whitespace-pre-line">
          {text.replaceAll(PAGE_BREAK, "\n")}
        </p>
      </Card>
    </>
  );
}

async function SavedPaper({ userId, documentId }: Saved) {
  const paper = await getSavedPaper(userId, documentId);
  if (!paper) return <Missing />;
  const { extracted_questions: questions } = paper;
  return (
    <>
      <h2 className="text-xl font-semibold">
        {[paper.exam_name, paper.year ?? "Year unknown"]
          .filter(Boolean)
          .join(", ")}
        : {plural(questions.length, "question")}
      </h2>
      <ol className="flex flex-col gap-3">
        {questions.map(({ id, number, body, type, marks }) => (
          <li key={id}>
            <Card solid className="flex flex-col gap-2 p-4">
              <p className="whitespace-pre-line">
                {number && <strong>{number} </strong>}
                {body}
              </p>
              <p className="text-sm text-muted">
                {type ? QUESTION_TYPES[type] : "Type unknown"},{" "}
                {marks === null ? "marks unknown" : plural(marks, "mark")}
              </p>
            </Card>
          </li>
        ))}
      </ol>
    </>
  );
}

async function SavedSyllabus({ userId, documentId }: Saved) {
  const syllabus = await getSavedSyllabus(userId, documentId);
  if (!syllabus) return <Missing />;
  return (
    <ol className="flex flex-col gap-3">
      {syllabus.chapters.map(({ id, title, topics }) => (
        <li key={id}>
          <Card solid className="flex flex-col gap-2 p-4">
            <h2 className="text-lg font-semibold">{title}</h2>
            <ul className="flex list-disc flex-col gap-1 pl-5">
              {topics.map((topic) => (
                <li key={topic.id}>{topic.title}</li>
              ))}
            </ul>
          </Card>
        </li>
      ))}
    </ol>
  );
}
