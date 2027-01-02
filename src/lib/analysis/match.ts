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
/** Enough time for one more request with its retry. */
const TIME_FOR_A_BATCH_MS = 60_000;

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
export function matchRequest(
  topics: readonly Topic[],
  questions: readonly Question[],
) {
  const lines = ["TOPICS"];
  topics.forEach(({ chapterId, chapter, title }, i) => {
    // Once for each chapter, not for each topic: requests have a size limit.
    if (topics[i - 1]?.chapterId !== chapterId) {
      lines.push(`Chapter: ${oneLine(chapter)}`);
    }
    lines.push(`T${i + 1}: ${oneLine(title)}`);
  });
  lines.push("", "QUESTIONS");
  questions.forEach((question, i) =>
    lines.push(`Q${i + 1}: ${shortened(question)}`),
  );
  return lines.join("\n");
}

/** Some models answer "Q1: Define a stack." where only "Q1" was asked for. */
const idIn = (text: string | null | undefined) =>
  /^\s*([QT]\d+)\b/.exec(text ?? "")?.[1] ?? "";

type Answer = {
  question: string;
  topic: string | null;
  confidence: keyof typeof CONFIDENCE;
}[];

/**
 * Keeps only ids that were in the request: an invented topic becomes "no topic".
 * Questions that AI left out are missing here too.
 */
export function matchesFromAi(
  answer: Answer,
  topics: readonly Topic[],
  questions: readonly Question[],
): Match[] {
  const topicOf = new Map(topics.map(({ id }, i) => [`T${i + 1}`, id]));
  const answerOf = new Map<string, Answer[number]>();
  for (const one of answer) {
    const id = idIn(one.question);
    if (!answerOf.has(id)) answerOf.set(id, one);
  }
  return questions.flatMap(({ id, outside }, i) => {
    const found = answerOf.get(`Q${i + 1}`);
    if (!found) return [];
    const topic = topicOf.get(idIn(found.topic)) ?? null;
    return {
      question: id,
      topic,
      // The student once said that nothing fits, so this needs their word.
      confidence: !topic
        ? 0
        : outside
          ? CONFIDENCE.low
          : CONFIDENCE[found.confidence],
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
  return questions.flatMap(({ id, chosenTitle }) => {
    const topic = chosenTitle && byTitle.get(sameTitle(chosenTitle));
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
  /** Questions in a batch that AI could not answer. The others still get a turn. */
  const skipped = new Set<string>();
  /** Questions that AI left out of an answer once. */
  const missed = new Set<string>();
  try {
    const ai = aiFor(admin, ownerId, deadline);
    for (let round = 0; round < MAX_ROUNDS; round++) {
      // Again in every round: papers and syllabi can change in the meantime.
      const data = await loadSubject(admin, ownerId, subjectId);
      if (!data?.syllabusId) break;
      const pending = pendingQuestions(data).filter(
        ({ id }) => !skipped.has(id),
      );
      if (pending.length === 0) break;

      let matches = carriedMatches(data.topics, pending);
      if (matches.length === 0) {
        if (!data.hasAcceptedNotice) break;
        // No problem: the open page, or the next visit, starts a new job.
        if (round > 0 && deadline - Date.now() < TIME_FOR_A_BATCH_MS) break;
        const batch = nextBatch(pending);
        const read = (answer: Answer) =>
          matchesFromAi(answer, data.topics, batch);
        try {
          const answer = await ai.matchTopics(
            matchRequest(data.topics, batch),
            (output) => read(output.matches).length > 0,
          );
          matches = read(answer.matches);
        } catch (cause) {
          if (!(cause instanceof AiError) || cause.code !== "ai_invalid") {
            throw cause;
          }
          problem = cause.code;
          for (const { id } of batch) skipped.add(id);
          continue;
        }
        const answered = new Set(matches.map(({ question }) => question));
        for (const { id } of batch) {
          if (answered.has(id)) continue;
          // Left out twice: the student decides.
          if (missed.has(id)) {
            matches.push({
              question: id,
              topic: null,
              confidence: 0,
              confirmed: false,
            });
          }
          missed.add(id);
        }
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
