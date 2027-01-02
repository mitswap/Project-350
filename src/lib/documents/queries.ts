import "server-only";
import { USER_DAILY } from "@/lib/ai/limits";
import { serverClient } from "@/lib/supabase/server";

/** After this long, the worker of a document must have been stopped. */
const LEASE_MS = 330_000;

type Client = Awaited<ReturnType<typeof serverClient>>;

type Result<T> = { data: T; error: { message: string } | null };

function maybe<T>({ data, error }: Result<T>) {
  if (error) throw new Error(error.message);
  return data;
}

function must<T>(result: Result<T>): NonNullable<T> {
  const data = maybe(result);
  if (data == null) throw new Error("The database returned no data");
  return data;
}

export const DOCUMENT_COLUMNS =
  "id, subject_id, kind, status, error_code, file_name, storage_path, mime_type, size_bytes, processing_started_at, created_at";

/** Every query names the owner: a class can share its rows with a student. */
export async function listSubjects(userId: string) {
  const supabase = await serverClient();
  const [subjects, unfinished] = await Promise.all([
    supabase
      .from("subjects")
      .select("id, name, papers(count), syllabi(count)")
      .eq("owner_id", userId)
      .order("name"),
    supabase
      .from("documents")
      .select(DOCUMENT_COLUMNS)
      .eq("owner_id", userId)
      .is("subject_id", null)
      .order("created_at", { ascending: false }),
  ]);
  return { subjects: must(subjects), unfinished: must(unfinished) };
}

export async function getSubject(userId: string, id: string) {
  const supabase = await serverClient();
  const [subject, documents, papers, syllabi] = await Promise.all([
    supabase
      .from("subjects")
      .select("id, name")
      .match({ id, owner_id: userId })
      .maybeSingle(),
    supabase
      .from("documents")
      .select(DOCUMENT_COLUMNS)
      .match({ subject_id: id, owner_id: userId })
      .order("created_at", { ascending: false }),
    supabase
      .from("papers")
      .select("document_id, exam_name, year, extracted_questions(count)")
      .match({ subject_id: id, owner_id: userId }),
    supabase
      .from("syllabi")
      .select("document_id, version, chapters(topics(count))")
      .match({ subject_id: id, owner_id: userId })
      .order("version", { ascending: false }),
  ]);
  const found = maybe(subject);
  if (!found) return null;
  return {
    subject: found,
    documents: must(documents),
    papers: must(papers),
    syllabi: must(syllabi),
  };
}

export async function getDocument(userId: string, id: string) {
  const supabase = await serverClient();
  const document = maybe(
    await supabase
      .from("documents")
      .select(`${DOCUMENT_COLUMNS}, draft, subjects(name)`)
      .match({ id, owner_id: userId })
      .maybeSingle(),
  );
  if (!document) return null;
  const started = document.processing_started_at;
  return {
    ...document,
    /** Nobody is working on it, so the page starts it again. */
    isStalled: started === null || Date.now() - Date.parse(started) > LEASE_MS,
  };
}

export async function getSavedPaper(userId: string, documentId: string) {
  const supabase = await serverClient();
  return maybe(
    await supabase
      .from("papers")
      .select(
        "exam_name, year, extracted_questions(id, number, body, type, marks)",
      )
      .match({ document_id: documentId, owner_id: userId })
      .order("position", { referencedTable: "extracted_questions" })
      .maybeSingle(),
  );
}

export async function getSavedSyllabus(userId: string, documentId: string) {
  const supabase = await serverClient();
  const syllabus = maybe(
    await supabase
      .from("syllabi")
      .select(
        "version, chapters(id, title, position, topics(id, title, position))",
      )
      .match({ document_id: documentId, owner_id: userId })
      .maybeSingle(),
  );
  syllabus?.chapters.sort((a, b) => a.position - b.position);
  for (const { topics } of syllabus?.chapters ?? []) {
    topics.sort((a, b) => a.position - b.position);
  }
  return syllabus;
}

export async function getNotes(userId: string, documentId: string) {
  const supabase = await serverClient();
  const notes = maybe(
    await supabase
      .from("documents")
      .select("extracted_text, source_text")
      .match({ id: documentId, owner_id: userId })
      .maybeSingle(),
  );
  return notes?.extracted_text ?? notes?.source_text ?? "";
}

/** The user's files as Storage sees them, which is what the quota counts. */
export async function listFiles(supabase: Client, userId: string) {
  const { data, error } = await supabase.storage
    .from("documents")
    .list(userId, { limit: 1000 });
  if (error) throw error;
  return data.map(({ name, created_at, metadata }) => ({
    path: `${userId}/${name}`,
    createdAt: created_at,
    size: Number(metadata?.size ?? 0),
  }));
}

/** What the upload form needs to know before the first click. */
export async function getUploadState(userId: string) {
  const supabase = await serverClient();
  const [profile, calls, files] = await Promise.all([
    supabase.from("profiles").select("ai_notice_at").eq("id", userId).single(),
    supabase.rpc("ai_calls_today", { p_feature: "reading" }),
    listFiles(supabase, userId),
  ]);
  return {
    hasAcceptedNotice: must(profile).ai_notice_at != null,
    readingsLeft: Math.max(0, USER_DAILY.reading - must(calls)),
    storedBytes: files.reduce((sum, { size }) => sum + size, 0),
  };
}
