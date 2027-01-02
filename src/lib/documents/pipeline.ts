import type { SupabaseClient } from "@supabase/supabase-js";
import { AiError, aiFor } from "@/lib/ai";
import type { Database, Json } from "@/lib/supabase/database.types";
import { paperFromAi, syllabusFromAi } from "./draft";
import { prepareSearch } from "@/lib/tutor/index-documents";
import { DocumentError, type ProblemCode } from "./errors";
import {
  checkFile,
  detectFileType,
  joinPages,
  MAX_SCANNED_PAGES,
  MAX_TEXT,
  PAGE_BREAK,
  sha256Hex,
} from "./files";
import { readPdf } from "./pdf";
import { toPictures } from "./pictures";

type Admin = SupabaseClient<Database>;
type DocumentRow = Database["public"]["Tables"]["documents"]["Row"];
type Changes = Database["public"]["Tables"]["documents"]["Update"];
type Ai = ReturnType<typeof aiFor>;

/** Vercel stops a request after 300 seconds. Leave time to save the result. */
const TIME_LIMIT_MS = 280_000;

/**
 * Processes one document from its last saved step. The caller has checked that
 * `ownerId` is the signed-in user. Safe to call at any time and more than once:
 * only one worker can claim a document.
 */
export async function processDocument(
  admin: Admin,
  ownerId: string,
  documentId: string,
) {
  const deadline = Date.now() + TIME_LIMIT_MS;
  const { data, error } = await admin.rpc("claim_document", {
    p_document: documentId,
    p_owner: ownerId,
  });
  if (error) throw new Error(`Claiming a document: ${error.message}`);
  const document = data[0];
  // Null, or given up after too many stopped workers.
  if (!document || document.status === "failed") return;

  /** Saves a step, unless another worker has taken over in the meantime. */
  const save = async (changes: Changes) => {
    const { data: saved, error: saveError } = await admin
      .from("documents")
      .update(changes)
      .eq("id", document.id)
      .eq("processing_token", document.processing_token ?? "")
      .select("id");
    if (saveError) throw new Error(`Saving a step: ${saveError.message}`);
    return saved.length > 0;
  };

  try {
    const ai = aiFor(admin, ownerId, deadline);
    let text = document.extracted_text ?? document.source_text;
    if (text === null) {
      const read = await extract(admin, document, ai);
      text = read.extracted_text;
      if (!(await save({ ...read, status: "structuring" }))) return;
    }
    if (text.length > MAX_TEXT) throw new DocumentError("too_long");
    if (document.kind === "material") {
      // Notes have no parts to review.
      if (await save({ status: "ready", processing_started_at: null })) {
        // Never throws: the notes are fine, and the next question tries again.
        await prepareSearch(admin, ownerId, document.subject_id);
      }
      return;
    }
    const draft = await structure(
      admin,
      document,
      text.replaceAll(PAGE_BREAK, "\n"),
      ai,
    );
    await save({
      status: "review",
      draft: draft as unknown as Json,
      processing_started_at: null,
    });
  } catch (cause) {
    const known = cause instanceof DocumentError || cause instanceof AiError;
    const code: ProblemCode = known ? cause.code : "unknown";
    if (!known) console.error("Processing a document failed:", cause);
    await save({
      status: "failed",
      error_code: code,
      processing_started_at: null,
    });
  }
}

/** File to text: locally if a PDF has real text, otherwise with AI. */
async function extract(admin: Admin, document: DocumentRow, ai: Ai) {
  const { data: blob } = await admin.storage
    .from("documents")
    .download(document.storage_path ?? "");
  if (!blob) throw new DocumentError("missing_file");
  const bytes = new Uint8Array(await blob.arrayBuffer());

  // The browser has checked all this, but a browser can be made to lie.
  const type = detectFileType(bytes);
  const problem = checkFile(bytes.length, type);
  if (problem || !type) throw new DocumentError(problem ?? "wrong_type");
  if ((await sha256Hex(bytes)) !== document.sha256) {
    throw new DocumentError("corrupt");
  }

  const pdf = type === "application/pdf" ? await readPdf(bytes) : null;
  const pageCount = pdf?.pageCount ?? 1;
  let text = pdf?.text;
  if (!text) {
    if (pageCount > MAX_SCANNED_PAGES)
      throw new DocumentError("too_many_scans");
    const pages: string[] = [];
    // One by one, for the limit per minute. A retry finds finished pages in the cache.
    for (const picture of await toPictures(bytes, type, pageCount)) {
      pages.push((await ai.readPicture(picture)).text);
    }
    text = joinPages(pages);
  }
  const clean = text.replaceAll("\0", "").toWellFormed();
  if (!clean.trim()) throw new DocumentError("nothing_found");
  if (clean.length > MAX_TEXT) throw new DocumentError("too_long");
  return {
    extracted_text: clean,
    page_count: pageCount,
    mime_type: type,
    size_bytes: bytes.length,
  };
}

/** Text to a draft for the student to review. */
async function structure(
  admin: Admin,
  document: DocumentRow,
  text: string,
  ai: Ai,
) {
  if (document.kind === "paper") {
    const draft = paperFromAi(await ai.readPaper(text), text);
    if (draft.questions.length === 0) throw new DocumentError("nothing_found");
    return draft;
  }
  let subjectName: string | null = null;
  if (document.subject_id) {
    const { data } = await admin
      .from("subjects")
      .select("name")
      .match({ id: document.subject_id, owner_id: document.owner_id })
      .maybeSingle();
    subjectName = data?.name ?? null;
  }
  const draft = syllabusFromAi(await ai.readSyllabus(text), subjectName);
  if (draft.chapters.length === 0) throw new DocumentError("nothing_found");
  return draft;
}
