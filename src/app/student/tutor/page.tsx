import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { NewChatButton } from "@/components/tutor/new-chat-button";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatePanel } from "@/components/ui/state-panel";
import { requireRole } from "@/lib/auth/viewer";
import { listThreads, SHOWN_THREADS } from "@/lib/tutor/queries";

export const metadata: Metadata = { title: "AI tutor" };

export default async function TutorPage() {
  const viewer = await requireRole("student");
  const { threads, subjects } = await listThreads(viewer.id);
  const date = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeZone: viewer.profile.timezone,
  });

  return (
    <>
      <h1 className="text-3xl font-bold md:text-4xl">AI tutor</h1>
      <section aria-labelledby="new-chat" className="flex flex-col gap-4">
        <h2 id="new-chat" className="text-2xl font-semibold">
          New chat
        </h2>
        {subjects.length === 0 ? (
          <StatePanel
            kind="empty"
            title="No subjects yet"
            action={
              <Button asChild>
                <Link href="/student">Add a subject</Link>
              </Button>
            }
          >
            <p>
              The tutor answers from your own papers, syllabus and notes, so it
              needs a subject first.
            </p>
          </StatePanel>
        ) : (
          <Card solid className="flex flex-col gap-3">
            <p>Which subject is your question about?</p>
            <ul className="flex flex-wrap gap-2">
              {subjects.map(({ id, name }) => (
                <li key={id}>
                  <NewChatButton subjectId={id} variant="glass">
                    {name}
                  </NewChatButton>
                </li>
              ))}
              {subjects.length > 1 && (
                <li>
                  <NewChatButton subjectId={null} variant="glass">
                    All subjects
                  </NewChatButton>
                </li>
              )}
            </ul>
          </Card>
        )}
      </section>

      {threads.length > 0 && (
        <section aria-labelledby="chats" className="flex flex-col gap-4">
          <h2 id="chats" className="text-2xl font-semibold">
            Your chats
          </h2>
          <ul className="flex flex-col gap-3">
            {threads.map(({ id, title, updated_at, subjects: subject }) => (
              <li key={id}>
                <Card solid className="p-0">
                  <Link
                    href={`/student/tutor/${id}`}
                    className="flex min-h-11 items-center gap-3 rounded-card p-4"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold wrap-anywhere">
                        {title}
                      </span>
                      <span className="block text-sm text-muted">
                        {subject?.name ?? "All subjects"},{" "}
                        {date.format(new Date(updated_at))}
                      </span>
                    </span>
                    <ChevronRight aria-hidden className="size-5 shrink-0" />
                  </Link>
                </Card>
              </li>
            ))}
          </ul>
          {threads.length === SHOWN_THREADS && (
            <p className="text-muted">
              These are your {SHOWN_THREADS} latest chats. Delete some to see
              older ones.
            </p>
          )}
        </section>
      )}
    </>
  );
}
