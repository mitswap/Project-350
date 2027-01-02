import "server-only";
import { z } from "zod";
import { USER_DAILY } from "@/lib/ai/limits";
import { analyse } from "@/lib/analysis/analyse";
import { loadSubject } from "@/lib/analysis/load";
import { serverClient } from "@/lib/supabase/server";
import { citationsSchema, type Message } from "./citations";

export const SHOWN_THREADS = 50;
export const SHOWN_MESSAGES = 200;
const QUICK_TOPICS = 4;

function check<T>({
  data,
  error,
}: {
  data: T;
  error: { message: string } | null;
}) {
  if (error) throw new Error(error.message);
  return data;
}

export async function listThreads(userId: string) {
  const supabase = await serverClient();
  const [threads, subjects] = await Promise.all([
    supabase
      .from("chat_threads")
      .select("id, title, updated_at, subjects(name)")
      .eq("owner_id", userId)
      .order("updated_at", { ascending: false })
      .limit(SHOWN_THREADS),
    supabase
      .from("subjects")
      .select("id, name")
      .eq("owner_id", userId)
      .order("name"),
  ]);
  return { threads: check(threads) ?? [], subjects: check(subjects) ?? [] };
}

/**
 * A saved chat, or an empty one if the address names a subject ("all" or an id). Null
 * if there is neither.
 */
export async function loadChat(
  userId: string,
  threadId: string,
  subject: unknown,
) {
  const supabase = await serverClient();
  const [found, profile, calls] = await Promise.all([
    supabase
      .from("chat_threads")
      .select("title, subject_id")
      .match({ id: threadId, owner_id: userId })
      .maybeSingle(),
    supabase.from("profiles").select("ai_notice_at").eq("id", userId).single(),
    supabase.rpc("ai_calls_today", { p_feature: "tutor" }),
  ]);
  const thread = check(found);
  const asked = z.union([z.literal("all"), z.uuid()]).safeParse(subject);
  if (!thread && !asked.success) return null;
  const subjectId = thread
    ? thread.subject_id
    : asked.data === "all"
      ? null
      : asked.data!;

  const [data, messages] = await Promise.all([
    subjectId ? loadSubject(supabase, userId, subjectId) : null,
    thread ? loadMessages(userId, threadId) : [],
  ]);
  if (subjectId && !data) return null;
  return {
    title: thread?.title ?? null,
    subject: data && subjectId ? { id: subjectId, name: data.name } : null,
    messages,
    topics: data
      ? analyse(data)
          .topics.filter(({ stars }) => stars === 5)
          .slice(0, QUICK_TOPICS)
          .map(({ title }) => title)
      : [],
    hasAcceptedNotice: check(profile)?.ai_notice_at != null,
    left: Math.max(0, USER_DAILY.tutor - (check(calls) ?? 0)),
  };
}

async function loadMessages(
  userId: string,
  threadId: string,
): Promise<Message[]> {
  const supabase = await serverClient();
  const rows = (
    check(
      await supabase
        .from("chat_messages")
        .select("id, role, content, stopped, citations")
        .match({ thread_id: threadId, owner_id: userId })
        .order("created_at", { ascending: false })
        .limit(SHOWN_MESSAGES),
    ) ?? []
  ).reverse();
  const messages = rows.map((row) => ({
    ...row,
    // Users can write their own rows, so this may be anything.
    citations: citationsSchema.safeParse(row.citations).data ?? [],
  }));
  const ids = new Set(
    messages.flatMap(({ citations }) =>
      citations
        .map(({ chunk }) => chunk)
        .filter((id) => z.uuid().safeParse(id).success),
    ),
  );
  const excerpts = new Map<string, string>();
  // In parts, because the ids travel in the address of the request.
  const all = [...ids];
  const parts = Array.from({ length: Math.ceil(all.length / 100) }, (_, i) =>
    all.slice(i * 100, (i + 1) * 100),
  );
  for (const result of await Promise.all(
    parts.map((part) =>
      supabase.from("document_chunks").select("id, content").in("id", part),
    ),
  )) {
    for (const { id, content } of check(result) ?? [])
      excerpts.set(id, content);
  }
  return messages.map((message) => ({
    ...message,
    citations: message.citations.map((one) => ({
      ...one,
      excerpt: excerpts.get(one.chunk) ?? null,
    })),
  }));
}
