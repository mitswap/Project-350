import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AiNotice } from "@/components/documents/ai-notice";
import { DeleteChatButton } from "@/components/documents/document-buttons";
import { SampleNotice } from "@/components/documents/sample-notice";
import { Chat } from "@/components/tutor/chat";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/viewer";
import { loadChat, SHOWN_MESSAGES } from "@/lib/tutor/queries";

export const metadata: Metadata = { title: "Chat with the tutor" };

export default async function ChatPage({
  params,
  searchParams,
}: PageProps<"/student/tutor/[id]">) {
  const viewer = await requireRole("student");
  const { id } = await params;
  const { subject: asked } = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const chat = await loadChat(viewer.id, id, asked);
  if (!chat) notFound();
  const { title, subject, messages } = chat;

  return (
    <>
      <div className="flex flex-col items-start gap-2">
        <Button asChild variant="ghost" className="-ml-5">
          <Link href="/student/tutor">← AI tutor</Link>
        </Button>
        <h1 className="max-w-full text-2xl font-bold wrap-anywhere md:text-3xl">
          {title ?? "New chat"}
        </h1>
        <Badge>{subject?.name ?? "All subjects"}</Badge>
      </div>
      <SampleNotice />
      {messages.length === SHOWN_MESSAGES && (
        <p className="text-muted">
          Only the latest {SHOWN_MESSAGES} messages are shown.
        </p>
      )}
      {chat.hasAcceptedNotice ? (
        <Chat
          key={id}
          threadId={id}
          subjectId={subject?.id ?? null}
          initialMessages={messages}
          topics={chat.topics}
          initialLeft={chat.left}
        />
      ) : (
        <>
          <h2 className="text-2xl font-semibold">Ask about your material</h2>
          <AiNotice />
        </>
      )}
      {title !== null && <DeleteChatButton id={id} />}
    </>
  );
}
