import { BookOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AddSection, UploadLimits } from "@/components/documents/add-section";
import { DocumentList } from "@/components/documents/document-list";
import { SampleNotice } from "@/components/documents/sample-notice";
import { SubjectForm } from "@/components/documents/subject-form";
import { Card } from "@/components/ui/card";
import { StatePanel } from "@/components/ui/state-panel";
import { requireRole } from "@/lib/auth/viewer";
import { getUploadState, listSubjects } from "@/lib/documents/queries";
import { plural } from "@/lib/utils";

export const metadata: Metadata = { title: "My subjects" };
/** Reading a file goes on after the response of the action that started it. */
export const maxDuration = 300;

export default async function StudentPage() {
  const { id, profile } = await requireRole("student");
  const [{ subjects, unfinished }, state] = await Promise.all([
    listSubjects(id),
    getUploadState(id),
  ]);

  return (
    <>
      <h1 className="text-3xl font-bold md:text-4xl">Hello, {profile.name}</h1>
      <SampleNotice />

      <section aria-labelledby="subjects" className="flex flex-col gap-4">
        <h2 id="subjects" className="text-2xl font-semibold">
          My subjects
        </h2>
        {subjects.length === 0 ? (
          <StatePanel kind="empty" title="No subjects yet">
            <p>
              Add a subject below. Then add its syllabus and as many past papers
              as you can find.
            </p>
          </StatePanel>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {subjects.map(({ id: subjectId, name, papers, syllabi }) => (
              <li key={subjectId}>
                <Card solid className="h-full p-0">
                  <Link
                    href={`/student/subjects/${subjectId}`}
                    className="flex h-full items-start gap-3 rounded-card p-5"
                  >
                    <BookOpen
                      aria-hidden
                      className="mt-0.5 size-5 shrink-0 text-primary"
                    />
                    <span className="min-w-0">
                      <span className="block text-lg font-semibold">
                        {name}
                      </span>
                      <span className="block text-sm text-muted">
                        {syllabi[0]?.count ? "Syllabus added" : "No syllabus"},{" "}
                        {plural(papers[0]?.count ?? 0, "paper")}
                      </span>
                    </span>
                  </Link>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      {unfinished.length > 0 && (
        <section aria-labelledby="unfinished" className="flex flex-col gap-4">
          <h2 id="unfinished" className="text-2xl font-semibold">
            New syllabi
          </h2>
          <DocumentList
            documents={unfinished.map(
              ({ id: documentId, status, file_name }) => ({
                id: documentId,
                status,
                title: file_name,
                detail: "Becomes a subject when you save it",
              }),
            )}
          />
        </section>
      )}

      <section aria-labelledby="add" className="flex flex-col gap-4">
        <h2 id="add" className="text-2xl font-semibold">
          Add a subject
        </h2>
        <Card solid>
          <SubjectForm />
        </Card>
        <p className="text-muted">Or start from its syllabus:</p>
        <AddSection state={state} subjectId={null} kind="syllabus" />
        <UploadLimits {...state} />
      </section>
    </>
  );
}
