"use server";

import { createHash, randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { forgetAnswers } from "@/lib/ai";
import { matchSubject } from "@/lib/analysis/match";
import { readForm, type FormState } from "@/lib/account/schemas";
import { requireRole } from "@/lib/auth/viewer";
import { adminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/lib/supabase/database.types";
import { serverClient } from "@/lib/supabase/server";
import {
  draftProblems,
  loosePaperSchema,
  looseSyllabusSchema,
  paperSchema,
  syllabusSchema,
} from "./draft";
import {
  FILE_TYPES,
  MAX_FILE_BYTES,
  MAX_STORED_BYTES,
  MAX_TEXT,
  type FileType,
} from "./files";
import { prepareSearch } from "@/lib/tutor/index-documents";
import { processDocument } from "./pipeline";
import { listFiles } from "./queries";

/**
 * Every action checks the user first, and then acts as that user, so row level
 * security applies too. Only the pipeline uses the secret key.
 */

const ORPHAN_AGE_MS = 3_600_000;
const FAILED = "That did not work. Please try again.";
const NEEDS_NOTICE = "Read and accept the notice about AI first.";

const id = z.uuid();
const target = z
  .object({
    subjectId: id.nullable(),
    kind: z.enum(["paper", "syllabus", "material"]),
  })
  // Only a syllabus can come before its subject.
  .refine(({ subjectId, kind }) => subjectId !== null || kind === "syllabus");
const sha256 = z.string().regex(/^[0-9a-f]{64}$/);
const fileType = z.enum(Object.keys(FILE_TYPES) as [FileType, ...FileType[]]);

export type AddTarget = z.infer<typeof target>;
export type AddResult =
  | { documentId: string }
  /** `duplicateOf` is the document that already has this content. */
  | { error: string; duplicateOf?: string };

async function student() {
  const viewer = await requireRole("student");
  return { userId: viewer.id, supabase: await serverClient() };
}
type Student = Awaited<ReturnType<typeof student>>;

async function hasAcceptedNotice({ userId, supabase }: Student) {
  const { data } = await supabase
    .from("profiles")
    .select("ai_notice_at")
    .eq("id", userId)
    .single();
  return data?.ai_notice_at != null;
}

/** Works on after the response, so closing the browser does not stop it. */
const startProcessing = (userId: string, documentId: string) =>
  after(() => processDocument(adminClient(), userId, documentId));

async function findDuplicate(
  { userId, supabase }: Student,
  { subjectId }: AddTarget,
  hash: string,
) {
  const query = supabase
    .from("documents")
    .select("id")
    .match({ owner_id: userId, sha256: hash });
  const { data } = await (
    subjectId ? query.eq("subject_id", subjectId) : query.is("subject_id", null)
  ).maybeSingle();
  return data?.id;
}

const duplicate = (documentId: string | undefined): AddResult => ({
  error: "You have already added this one.",
  duplicateOf: documentId,
});

async function insertDocument(
  user: Student,
  to: AddTarget,
  row: Omit<
    Database["public"]["Tables"]["documents"]["Insert"],
    "owner_id" | "subject_id" | "kind"
  >,
): Promise<AddResult> {
  const { data, error } = await user.supabase
    .from("documents")
    .insert({
      owner_id: user.userId,
      subject_id: to.subjectId,
      kind: to.kind,
      ...row,
    })
    .select("id")
    .single();
  if (!error) return { documentId: data.id };
  if (error.code === "23505") {
    return duplicate(await findDuplicate(user, to, row.sha256));
  }
  console.error("Adding a document failed:", error.message);
  return { error: FAILED };
}

export async function acceptAiNotice() {
  const { userId, supabase } = await student();
  const { error } = await supabase
    .from("profiles")
    .update({ ai_notice_at: new Date().toISOString() })
    .eq("id", userId);
  if (error) throw new Error(error.message);
  refresh();
}

const subjectForm = z.object({
  name: z
    .string({ error: "Name the subject." })
    .trim()
    .min(1, "Name the subject.")
    .max(120, "Use 120 characters or fewer."),
});

export async function createSubject(
  _state: FormState,
  form: FormData,
): Promise<FormState> {
  const { userId, supabase } = await student();
  const input = readForm(subjectForm, form);
  if ("state" in input) return input.state;
  const { data, error } = await supabase
    .from("subjects")
    .insert({ owner_id: userId, name: input.data.name })
    .select("id")
    .single();
  if (error) {
    console.error("Creating a subject failed:", error.message);
    return { status: "error", message: FAILED };
  }
  redirect(`/student/subjects/${data.id}`);
}

export async function deleteSubject(subjectId: string): Promise<FormState> {
  const { userId, supabase } = await student();
  const key = { id: id.parse(subjectId), owner_id: userId };
  const { data: documents, error: listError } = await supabase
    .from("documents")
    .select("storage_path")
    .match({ subject_id: key.id, owner_id: userId });
  const { error } = listError
    ? { error: listError }
    : await supabase.from("subjects").delete().match(key);
  if (error) {
    console.error("Deleting a subject failed:", error.message);
    return { status: "error", message: FAILED };
  }
  await removeFiles(
    supabase,
    documents?.flatMap(({ storage_path }) => storage_path ?? []) ?? [],
  );
  await forgetAnswers(adminClient(), userId);
  redirect("/student");
}

/** Rows go first. A file that stays behind is found by removeOrphans later. */
async function removeFiles(supabase: Student["supabase"], paths: string[]) {
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from("documents").remove(paths);
  if (error) console.error("Deleting files failed:", error.message);
}

/** Deletes files whose upload was cut off, and returns the space in use. */
async function removeOrphans({ userId, supabase }: Student) {
  const files = await listFiles(supabase, userId);
  const { data: rows, error } = await supabase
    .from("documents")
    .select("storage_path")
    .eq("owner_id", userId)
    .not("storage_path", "is", null);
  if (error) throw new Error(error.message);
  const known = new Set(rows.map(({ storage_path }) => storage_path));
  const orphans = files.filter(
    ({ path, createdAt }) =>
      !known.has(path) &&
      createdAt !== null &&
      Date.now() - Date.parse(createdAt) > ORPHAN_AGE_MS,
  );
  await removeFiles(
    supabase,
    orphans.map(({ path }) => path),
  );
  return files
    .filter((file) => !orphans.includes(file))
    .reduce((sum, { size }) => sum + size, 0);
}

const uploadRequest = z.object({
  to: target,
  sha256,
  size: z.number().int().min(1).max(MAX_FILE_BYTES),
  type: fileType,
});

/** Checks what can be checked before the upload, and names the file. */
export async function prepareUpload(
  input: z.infer<typeof uploadRequest>,
): Promise<{ path: string } | { error: string; duplicateOf?: string }> {
  const user = await student();
  const request = uploadRequest.safeParse(input);
  if (!request.success) return { error: FAILED };
  const { to, size, type } = request.data;
  if (!(await hasAcceptedNotice(user))) return { error: NEEDS_NOTICE };

  const existing = await findDuplicate(user, to, request.data.sha256);
  if (existing)
    return { error: "You have already added this one.", duplicateOf: existing };
  if ((await removeOrphans(user)) + size > MAX_STORED_BYTES) {
    return { error: STORAGE_FULL };
  }
  return { path: `${user.userId}/${randomUUID()}.${FILE_TYPES[type]}` };
}

const STORAGE_FULL =
  "Your 50 MB of storage are full. Delete a file you no longer need.";

const uploadedFile = uploadRequest.extend({
  path: z.string().max(200),
  fileName: z.string(),
});

/** Not if this very file is registered already, as after a double click. */
async function removeUnregistered({ userId, supabase }: Student, path: string) {
  if (!path.startsWith(`${userId}/`)) return;
  const { data, error } = await supabase
    .from("documents")
    .select("id")
    .eq("storage_path", path)
    .maybeSingle();
  if (!data && !error) await removeFiles(supabase, [path]);
}

/** Records a finished upload and starts reading it. */
export async function registerUpload(
  input: z.infer<typeof uploadedFile>,
): Promise<AddResult> {
  const user = await student();
  const request = uploadedFile.safeParse(input);
  if (!request.success) return { error: FAILED };
  const { to, size, type, path, fileName, sha256: hash } = request.data;
  if (!(await hasAcceptedNotice(user))) return { error: NEEDS_NOTICE };
  // Uploads in several tabs can each have seen free space.
  const files = await listFiles(user.supabase, user.userId);
  if (files.reduce((sum, file) => sum + file.size, 0) > MAX_STORED_BYTES) {
    await removeUnregistered(user, path);
    return { error: STORAGE_FULL };
  }

  const result = await insertDocument(user, to, {
    file_name:
      fileName.replaceAll("\0", "").toWellFormed().trim().slice(-255) ||
      "Untitled",
    storage_path: path,
    mime_type: type,
    size_bytes: size,
    sha256: hash,
  });
  if ("documentId" in result) startProcessing(user.userId, result.documentId);
  else await removeUnregistered(user, path);
  return result;
}

const pasted = z.object({
  to: target,
  text: z
    .string()
    .transform((text) => text.replaceAll("\0", "").toWellFormed().trim())
    .pipe(
      z
        .string()
        .min(20, "Paste at least a few lines.")
        .max(MAX_TEXT, `Use ${MAX_TEXT} characters or fewer.`),
    ),
});

export async function addPastedText(
  input: z.input<typeof pasted>,
): Promise<AddResult> {
  const user = await student();
  const request = pasted.safeParse(input);
  if (!request.success) {
    return { error: request.error.issues[0]?.message ?? FAILED };
  }
  const { to, text } = request.data;
  if (!(await hasAcceptedNotice(user))) return { error: NEEDS_NOTICE };
  const result = await insertDocument(user, to, {
    file_name: PASTED_NAMES[to.kind],
    source_text: text,
    sha256: createHash("sha256").update(text).digest("hex"),
  });
  if ("documentId" in result) startProcessing(user.userId, result.documentId);
  return result;
}

const PASTED_NAMES = {
  paper: "Pasted paper",
  syllabus: "Pasted syllabus",
  material: "Pasted notes",
};

const emptyDraft = (
  kind: Database["public"]["Enums"]["document_kind"],
  subjectName: string,
): Json =>
  kind === "paper"
    ? { examName: null, year: null, questions: [] }
    : { subjectName, chapters: [] };

async function subjectName(
  { userId, supabase }: Student,
  subjectId: string | null,
) {
  if (!subjectId) return "";
  const { data } = await supabase
    .from("subjects")
    .select("name")
    .match({ id: subjectId, owner_id: userId })
    .maybeSingle();
  return data?.name ?? "";
}

/** Goes straight to the review screen, with nothing in it. Uses no AI. */
export async function addByHand(input: AddTarget): Promise<AddResult> {
  const user = await student();
  const request = target.safeParse(input);
  if (!request.success || request.data.kind === "material") {
    return { error: FAILED };
  }
  const to = request.data;
  return insertDocument(user, to, {
    file_name: to.kind === "paper" ? "Typed paper" : "Typed syllabus",
    source_text: "",
    // There is no content to compare, so no two of these are duplicates.
    sha256: createHash("sha256").update(randomUUID()).digest("hex"),
    status: "review",
    draft: emptyDraft(to.kind, await subjectName(user, to.subjectId)),
  });
}

/** Continues a job whose server was stopped. Harmless if it is still running. */
export async function resumeDocument(documentId: string) {
  const { userId } = await student();
  startProcessing(userId, id.parse(documentId));
}

export async function retryDocument(documentId: string) {
  const { userId, supabase } = await student();
  const key = { id: id.parse(documentId), owner_id: userId };
  // Leaves "failed" before the page refreshes, so that it shows the progress.
  const { error } = await supabase
    .from("documents")
    .update({ status: "uploaded", processing_started_at: null, attempts: 0 })
    .match({ ...key, status: "failed" });
  if (error) throw new Error(error.message);
  startProcessing(userId, key.id);
  refresh();
}

/** For a failed document: the student types what AI could not read. */
export async function reviewByHand(documentId: string) {
  const user = await student();
  const key = { id: id.parse(documentId), owner_id: user.userId };
  const { data } = await user.supabase
    .from("documents")
    .select("kind, subject_id")
    .match(key)
    .maybeSingle();
  if (!data || data.kind === "material") return;
  const { error } = await user.supabase
    .from("documents")
    .update({
      status: "review",
      error_code: null,
      draft: emptyDraft(data.kind, await subjectName(user, data.subject_id)),
    })
    .match({ ...key, status: "failed" });
  if (error) throw new Error(error.message);
  refresh();
}

/** Keeps unfinished edits, so that closing the page does not lose them. */
export async function saveDraft(
  documentId: string,
  draft: unknown,
): Promise<boolean> {
  const { userId, supabase } = await student();
  const parsed = z
    .union([loosePaperSchema, looseSyllabusSchema])
    .safeParse(draft);
  if (!parsed.success) return false;
  const kind = "questions" in parsed.data ? "paper" : "syllabus";
  const { data, error } = await supabase
    .from("documents")
    .update({ draft: parsed.data })
    .match({ id: id.parse(documentId), owner_id: userId, kind })
    .eq("status", "review")
    .select("id");
  if (error) console.error("Saving a draft failed:", error.message);
  return !error && data.length > 0;
}

export type ReviewResult = {
  message: string;
  fields?: Record<string, string>;
};

/** Turns the reviewed draft into a paper or a syllabus. */
export async function finishReview(
  documentId: string,
  draft: unknown,
): Promise<ReviewResult> {
  const { userId, supabase } = await student();
  const { data: document } = await supabase
    .from("documents")
    .select("kind, subject_id, status")
    .match({ id: id.parse(documentId), owner_id: userId })
    .maybeSingle();
  if (!document) return { message: "This document no longer exists." };
  if (document.status !== "review") {
    return {
      message:
        "This was already saved, perhaps in another tab. Reload the page.",
    };
  }

  const schema = document.kind === "paper" ? paperSchema : syllabusSchema;
  const parsed = schema.safeParse(draft);
  if (!parsed.success) {
    return {
      message: "Check the marked fields.",
      fields: draftProblems(parsed.error),
    };
  }
  const args = { p_document: documentId, p_draft: parsed.data };
  const { data: subjectId, error } =
    document.kind === "paper"
      ? await supabase.rpc("save_paper", args).then(({ error: failed }) => ({
          data: document.subject_id,
          error: failed,
        }))
      : await supabase.rpc("save_syllabus", args);
  if (error || !subjectId) {
    console.error("Saving a review failed:", error?.message);
    return { message: FAILED };
  }
  // New papers and new syllabi both need matching, which goes on after the response.
  after(() =>
    Promise.all([
      matchSubject(adminClient(), userId, subjectId),
      prepareSearch(adminClient(), userId, subjectId),
    ]),
  );
  redirect(`/student/subjects/${subjectId}?saved=${document.kind}`);
}

/** Deletes a document with everything that came from it. */
export async function deleteDocument(documentId: string): Promise<FormState> {
  const { userId, supabase } = await student();
  const key = { document_id: id.parse(documentId), owner_id: userId };
  const { data: document } = await supabase
    .from("documents")
    .select("subject_id, storage_path")
    .match({ id: key.document_id, owner_id: userId })
    .maybeSingle();
  if (!document) redirect("/student");
  for (const step of [
    () => supabase.from("papers").delete().match(key),
    () => supabase.from("syllabi").delete().match(key),
    () =>
      supabase
        .from("documents")
        .delete()
        .match({ id: key.document_id, owner_id: userId }),
  ]) {
    const { error } = await step();
    if (error) {
      console.error("Deleting a document failed:", error.message);
      return { status: "error", message: FAILED };
    }
  }
  if (document.storage_path) {
    await removeFiles(supabase, [document.storage_path]);
  }
  await forgetAnswers(adminClient(), userId);
  redirect(
    document.subject_id
      ? `/student/subjects/${document.subject_id}`
      : "/student",
  );
}

/**
 * Frees the storage but keeps the questions. The row stays, with the text in
 * place of the file, so that the same file is still recognised.
 */
export async function deleteFileOnly(documentId: string): Promise<FormState> {
  const { userId, supabase } = await student();
  const key = { id: id.parse(documentId), owner_id: userId };
  const { data: document } = await supabase
    .from("documents")
    .select("storage_path, extracted_text")
    .match({ ...key, status: "ready" })
    .maybeSingle();
  if (!document?.storage_path) return { status: "error", message: FAILED };
  const { error } = await supabase
    .from("documents")
    .update({
      storage_path: null,
      source_text: document.extracted_text ?? "",
      size_bytes: null,
    })
    .match(key);
  if (error) {
    console.error("Removing a file failed:", error.message);
    return { status: "error", message: FAILED };
  }
  await removeFiles(supabase, [document.storage_path]);
  // The page then says that the file is gone.
  refresh();
  return { status: "idle" };
}
