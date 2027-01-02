import type { SupabaseClient } from "@supabase/supabase-js";
import { AiError, aiFor } from "@/lib/ai";
import type { AiErrorCode } from "@/lib/ai/errors";
import type { Database } from "@/lib/supabase/database.types";
import { pendingQuestions, type Question, type Topic } from "./analyse";
import { loadSubject } from "./load";

type Admin = SupabaseClient<Database>;

/** Vercel stops a request after 300 seconds. Leave time to save the result. */
const TIME_LIMIT_MS = 280_000;
const MAX_ROUNDS = 100;

/** Small enough for the free limit of tokens per minute. */
const BATCH_QUESTIONS = 25;
const BATCH_CHARACTERS = 7_000;
/** The start of a long question is enough to find its topic. */
const QUESTION_CHARACTERS = 600;
const CONFIDENCE = { high: 0.95, medium: 0.7, low: 0.3 };

export type Match = {
  question: string;
  topic: string | null;
  confidence: number;
  confirmed: boolean;
};

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
const shortened = ({ body }: Question) =>
  oneLine(body).slice(0, QUESTION_CHARACTERS).toWellFormed();

export function nextBatch(questions: readonly Question[]) {
  const batch: Question[] = [];
  let size = 0;
  for (const question of questions) {
    size += shortened(question).length;
    if (batch.length === BATCH_QUESTIONS) break;
    if (batch.length > 0 && size > BATCH_CHARACTERS) break;
    batch.push(question);
  }
  return batch;
}

/** AI sees short ids, which cost less and mean nothing outside this request. */
export const matchRequest = (
  topics: readonly Topic[],
  questions: readonly Question[],
) =>
  [
    "TOPICS",
    ...topics.map(
      ({ chapter, title }, i) =>
        `T${i + 1}: ${oneLine(chapter)} > ${oneLine(title)}`,
    ),
    "",
    "QUESTIONS",
    ...questions.map((question, i) => `Q${i + 1}: ${shortened(question)}`),
  ].join("\n");

/** Some models answer "Q1: Define a stack." where only "Q1" was asked for. */
const idIn = (text: string | null | undefined) =>
  /^\s*([QT]\d+)\b/.exec(text ?? "")?.[1] ?? "";

/**
 * Keeps only ids that were in the request. Anything else, and every question that AI
 * left out, has no topic, and so goes to the student. Null if nothing is usable.
 */
export function matchesFromAi(
  answer: {
    question: string;
    topic: string | null;
    confidence: keyof typeof CONFIDENCE;
  }[],
  topics: readonly Topic[],
  questions: readonly Question[],
): Match[] | null {
  const topicOf = new Map(topics.map(({ id }, i) => [`T${i + 1}`, id]));
  const answerOf = new Map<string, (typeof answer)[number]>();
  for (const one of answer) {
    const id = idIn(one.question);
    if (!answerOf.has(id)) answerOf.set(id, one);
  }
  if (!questions.some((_, i) => answerOf.has(`Q${i + 1}`))) return null;
  return questions.map(({ id }, i) => {
    const found = answerOf.get(`Q${i + 1}`);
    const topic = topicOf.get(idIn(found?.topic)) ?? null;
    return {
      question: id,
      topic,
      confidence: topic && found ? CONFIDENCE[found.confidence] : 0,
      confirmed: false,
    };
  });
}

const sameTitle = (title: string) => oneLine(title).toLowerCase();

/** A new syllabus keeps the student's own decisions, where the topic is still in it. */
export function carriedMatches(
  topics: readonly Topic[],
  questions: readonly Question[],
): Match[] {
  const byTitle = new Map<string, Topic | null>();
  for (const topic of topics) {
    const key = sameTitle(topic.title);
    // Two topics with one title: nobody can say which one was meant.
    byTitle.set(key, byTitle.has(key) ? null : topic);
  }
  return questions.flatMap(({ id, match }) => {
    const topic = match?.confirmed && byTitle.get(sameTitle(match.title));
    return topic
      ? [{ question: id, topic: topic.id, confidence: 1, confirmed: true }]
      : [];
  });
}

/**
 * Compares every waiting question of a subject with its syllabus. The caller has
 * checked that `ownerId` is the signed-in user. Each batch is saved, so a stopped job
 * continues where it was. Safe to call at any time: one worker at a time.
 */
export async function matchSubject(
  admin: Admin,
  ownerId: string,
  subjectId: string,
) {
  const deadline = Date.now() + TIME_LIMIT_MS;
  const { data: token, error } = await admin.rpc("claim_matching", {
    p_subject: subjectId,
    p_owner: ownerId,
  });
  if (error) throw new Error(`Claiming a subject: ${error.message}`);
  if (!token) return;

  let problem: AiErrorCode | "unknown" | null = null;
  try {
    const ai = aiFor(admin, ownerId, deadline);
    for (let round = 0; round < MAX_ROUNDS; round++) {
      // Again in every round: papers and syllabi can change in the meantime.
      const data = await loadSubject(admin, ownerId, subjectId);
      if (!data?.syllabusId) break;
      const pending = pendingQuestions(data);
      if (pending.length === 0) break;

      let matches: Match[] | null = carriedMatches(data.topics, pending);
      if (matches.length === 0) {
        if (!data.hasAcceptedNotice) break;
        const batch = nextBatch(pending);
        const answer = await ai.matchTopics(matchRequest(data.topics, batch));
        matches = matchesFromAi(answer.matches, data.topics, batch);
        if (!matches) throw new AiError("ai_invalid");
      }
      const { error: saveError } = await admin.rpc("save_matches", {
        p_owner: ownerId,
        p_syllabus: data.syllabusId,
        p_matches: matches,
      });
      if (saveError) throw new Error(`Saving matches: ${saveError.message}`);
    }
  } catch (cause) {
    problem = cause instanceof AiError ? cause.code : "unknown";
    if (problem === "unknown") console.error("Matching failed:", cause);
  }
  const { error: endError } = await admin
    .from("subjects")
    .update({ matching_started_at: null, matching_error: problem })
    .match({ id: subjectId, matching_token: token });
  if (endError) console.error("Ending a matching job:", endError.message);
}
