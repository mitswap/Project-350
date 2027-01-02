import type { SupabaseClient } from "@supabase/supabase-js";
import { AiError, aiFor } from "@/lib/ai";
import { USER_DAILY } from "@/lib/ai/limits";
import { sourcesShown, tutorPrompt } from "@/lib/ai/tutor";
import { paperName } from "@/lib/analysis/analyse";
import type { Database } from "@/lib/supabase/database.types";
import { searchTerms, searchText } from "./chunks";
import { citedNumbers, type Message } from "./citations";
import { indexDocuments } from "./index-documents";
import type { Question, TutorError, TutorEvent } from "./protocol";

type Client = SupabaseClient<Database>;

const TIME_LIMIT_MS = 110_000;
const MAX_ANSWER = 40_000;
const MAX_TITLE = 80;
/** More would not fit into the request anyway. */
const HISTORY_MESSAGES = 8;
const KINDS = {
  paper: "past paper",
  syllabus: "syllabus",
  material: "study notes",
};

class TutorProblem extends Error {
  constructor(readonly code: TutorError) {
    super(code);
  }
}

function must<T>(
  { data, error }: { data: T; error: { message: string } | null },
  doing: string,
) {
  if (error) throw new Error(`${doing}: ${error.message}`);
  return data as NonNullable<T>;
}

/** The chat, which starts to exist with its first question. */
async function openThread(client: Client, userId: string, request: Question) {
  const find = () =>
    client
      .from("chat_threads")
      .select("id, subject_id")
      .match({ id: request.threadId, owner_id: userId })
      .maybeSingle();
  const found = await find();
  if (found.error) throw new Error(`Opening a chat: ${found.error.message}`);
  if (found.data) return found.data;
  if (request.question === null) throw new TutorProblem("not_found");
  const created = await client
    .from("chat_threads")
    .insert({
      id: request.threadId,
      owner_id: userId,
      subject_id: request.subjectId,
      title: request.question
        .replace(/\s+/g, " ")
        .slice(0, MAX_TITLE)
        .toWellFormed(),
    })
    .select("id, subject_id")
    .single();
  // The subject, or a chat with this id, belongs to somebody else or is gone.
  if (created.error) {
    console.error("Starting a chat failed:", created.error.message);
    throw new TutorProblem("not_found");
  }
  return created.data;
}

/** The latest messages, oldest first, ending with the question to answer. */
async function openQuestion(
  client: Client,
  userId: string,
  threadId: string,
  text: string | null,
) {
  if (text !== null) {
    must(
      await client
        .from("chat_messages")
        .insert({
          owner_id: userId,
          thread_id: threadId,
          role: "user",
          content: text,
        })
        .select("id"),
      "Saving a question",
    );
  }
  const latest = must(
    await client
      .from("chat_messages")
      .select("id, role, content, created_at")
      .match({ thread_id: threadId, owner_id: userId })
      .order("created_at", { ascending: false })
      .limit(HISTORY_MESSAGES),
    "Reading a chat",
  );
  const at = latest.findIndex(({ role }) => role === "user");
  const question = latest[at];
  if (!question) throw new TutorProblem("not_found");
  return { question, history: latest.slice(at + 1).reverse() };
}

async function findSources(
  client: Client,
  subjectId: string | null,
  about: string,
  ai: ReturnType<typeof aiFor>,
) {
  const embedding = await ai.embedQuestion(about);
  // As the user: row level security decides what can be found.
  return must(
    await client.rpc("search_chunks", {
      // The generated type does not know that these may be null.
      p_subject: subjectId as string,
      p_terms: searchTerms(about),
      p_embedding: (embedding && JSON.stringify(embedding)) as string,
    }),
    "Searching",
  );
}

/**
 * Answers one question, and reports everything through `send`. Never throws. The caller
 * has checked the user. `client` acts as that user; `admin` is for the AI quota.
 */
export async function answerQuestion({
  client,
  admin,
  userId,
  request,
  signal,
  send,
}: {
  client: Client;
  admin: Client;
  userId: string;
  request: Question;
  /** Aborted when the student stops the answer or leaves. */
  signal: AbortSignal;
  send: (event: TutorEvent) => void;
}) {
  const callsLeft = async () => {
    const { data } = await client.rpc("ai_calls_today", { p_feature: "tutor" });
    return Math.max(0, USER_DAILY.tutor - (data ?? 0));
  };
  try {
    const thread = await openThread(client, userId, request);
    const { question, history } = await openQuestion(
      client,
      userId,
      thread.id,
      request.question,
    );
    const ai = aiFor(admin, userId, Date.now() + TIME_LIMIT_MS);
    await indexDocuments(admin, userId, thread.subject_id, ai);
    const previous = history.findLast(({ role }) => role === "user")?.content;
    const found = await findSources(
      client,
      thread.subject_id,
      searchText(question.content, previous),
      ai,
    );
    const prompt = tutorPrompt({
      mode: request.mode,
      sources: found.map(({ kind, page, content }) => ({
        kind: KINDS[kind],
        page,
        text: content,
      })),
      history,
      question: question.content,
    });

    let answer = "";
    for await (const text of ai.tutor(prompt, signal)) {
      answer += text;
      send({ type: "text", text });
    }
    answer = answer.toWellFormed().slice(0, MAX_ANSWER);
    // Stopped before the first word: the question stays, and can be asked again.
    if (!answer.trim()) return;

    // Code decides what counts as a source, not the model.
    const citations = citedNumbers(answer, sourcesShown(prompt)).map((n) => {
      const source = found[n - 1]!;
      return {
        n,
        chunk: source.id,
        document: source.owner_id === userId ? source.document_id : null,
        title:
          source.kind === "paper" && (source.exam_name || source.exam_year)
            ? paperName({
                examName: source.exam_name,
                year: source.exam_year,
              })
            : source.file_name,
        page: source.page,
      };
    });
    const saved = must(
      await client
        .from("chat_messages")
        .insert({
          owner_id: userId,
          thread_id: thread.id,
          role: "assistant",
          content: answer,
          citations,
          stopped: signal.aborted,
          // Right after its question, even if the student has asked another since.
          created_at: new Date(
            Date.parse(question.created_at) + 1,
          ).toISOString(),
        })
        .select("id, role, content, stopped")
        .single(),
      "Saving an answer",
    );
    // A new answer replaces the one before it.
    const { data: next } = await client
      .from("chat_messages")
      .select("created_at")
      .match({ thread_id: thread.id, role: "user" })
      .gt("created_at", question.created_at)
      .order("created_at")
      .limit(1)
      .maybeSingle();
    let older = client
      .from("chat_messages")
      .delete()
      .match({ thread_id: thread.id, owner_id: userId, role: "assistant" })
      .gt("created_at", question.created_at)
      .neq("id", saved.id);
    if (next) older = older.lt("created_at", next.created_at);
    await older;
    await client
      .from("chat_threads")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", thread.id);

    const message: Message = {
      ...saved,
      citations: citations.map((one) => ({
        ...one,
        excerpt: found[one.n - 1]!.content,
      })),
    };
    send({ type: "done", message, left: await callsLeft() });
  } catch (cause) {
    const isKnown = cause instanceof AiError || cause instanceof TutorProblem;
    if (!isKnown) console.error("Answering a question failed:", cause);
    send({
      type: "error",
      code: isKnown ? cause.code : "unknown",
      left: await callsLeft().catch(() => undefined),
    });
  }
}
