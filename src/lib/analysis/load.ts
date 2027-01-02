import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { SubjectData } from "./analyse";

/** After this long, the worker must have been stopped. As in claim_matching(). */
const LEASE_MS = 330_000;
/** The API returns at most this many rows at once. */
const PAGE = 1000;

type Result<T> = { data: T | null; error: { message: string } | null };

function check<T>({ data, error }: Result<T>) {
  if (error) throw new Error(error.message);
  return data;
}

async function allRows<T>(
  read: (from: number, to: number) => PromiseLike<Result<T[]>>,
) {
  const rows: T[] = [];
  for (;;) {
    const page = check(await read(rows.length, rows.length + PAGE - 1)) ?? [];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

/**
 * Everything that ratings are made from, or null if the user has no such subject.
 * Every query names the owner, so it is safe with the secret key too.
 */
export async function loadSubject(
  client: SupabaseClient<Database>,
  userId: string,
  subjectId: string,
) {
  const own = { owner_id: userId, subject_id: subjectId };
  const [subject, profile, syllabus, papers, questions] = await Promise.all([
    client
      .from("subjects")
      .select("id, name, matching_started_at, matching_error")
      .match({ id: subjectId, owner_id: userId })
      .maybeSingle(),
    client
      .from("profiles")
      .select("ai_notice_at")
      .eq("id", userId)
      .maybeSingle(),
    client
      .from("syllabi")
      .select("id")
      .match(own)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle(),
    allRows((from, to) =>
      client
        .from("papers")
        .select("id, document_id, exam_name, year")
        .match(own)
        .order("created_at")
        .order("id")
        .range(from, to),
    ),
    allRows((from, to) =>
      client
        .from("extracted_questions")
        .select(
          `id, paper_id, number, body, type, marks, matched_syllabus_id, outside_syllabus,
          papers!inner(subject_id), question_topics(topic_id, confidence, confirmed, topics(title))`,
        )
        .eq("owner_id", userId)
        .eq("papers.subject_id", subjectId)
        .order("paper_id")
        .order("position")
        .order("id")
        .range(from, to),
    ),
  ]);
  const found = check(subject);
  if (!found) return null;
  const syllabusId = check(syllabus)?.id ?? null;
  const topics = syllabusId
    ? await allRows((from, to) =>
        client
          .from("topics")
          .select(
            "id, title, position, chapters!inner(id, title, position, syllabus_id)",
          )
          .eq("owner_id", userId)
          .eq("chapters.syllabus_id", syllabusId)
          .order("id")
          .range(from, to),
      )
    : [];
  topics.sort(
    (a, b) =>
      a.chapters.position - b.chapters.position || a.position - b.position,
  );

  const started = found.matching_started_at;
  const data: SubjectData = {
    syllabusId,
    topics: topics.map(({ id, title, chapters }) => ({
      id,
      title,
      chapterId: chapters.id,
      chapter: chapters.title,
    })),
    papers: papers.map(({ id, document_id, exam_name, year }) => ({
      id,
      documentId: document_id,
      examName: exam_name,
      year,
    })),
    questions: questions.map((row) => {
      // save_matches() and set_question_topic() keep one topic for each question.
      const [match] = row.question_topics;
      return {
        id: row.id,
        paperId: row.paper_id,
        number: row.number,
        body: row.body,
        type: row.type,
        marks: row.marks,
        syllabusId: row.matched_syllabus_id,
        outside: row.outside_syllabus,
        match: match
          ? {
              topicId: match.topic_id,
              title: match.topics?.title ?? "",
              confidence: match.confidence,
              confirmed: match.confirmed,
            }
          : null,
      };
    }),
  };
  return {
    ...data,
    name: found.name,
    hasAcceptedNotice: check(profile)?.ai_notice_at != null,
    isRunning: started !== null && Date.now() - Date.parse(started) < LEASE_MS,
    problem: found.matching_error,
  };
}
