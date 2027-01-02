import type { SupabaseClient } from "@supabase/supabase-js";
import { aiFor } from "@/lib/ai";
import type { Database } from "@/lib/supabase/database.types";
import { toChunks } from "./chunks";

type Admin = SupabaseClient<Database>;
type Ai = Pick<ReturnType<typeof aiFor>, "embedDocument">;

const TIME_LIMIT_MS = 60_000;

/**
 * Splits every saved document that the tutor cannot search yet. The caller has checked
 * that `ownerId` is the signed-in user. Without a subject: all of their documents.
 * Safe to repeat: save_chunks() does nothing the second time.
 */
export async function indexDocuments(
  admin: Admin,
  ownerId: string,
  subjectId: string | null,
  ai: Ai,
) {
  let query = admin
    .from("documents")
    .select("id, kind, source_text, extracted_text, page_count")
    .match({ owner_id: ownerId, status: "ready" })
    .is("indexed_at", null);
  if (subjectId) query = query.eq("subject_id", subjectId);
  const { data: documents, error } = await query;
  if (error) throw new Error(`Listing documents: ${error.message}`);

  for (const document of documents) {
    const text =
      document.extracted_text ||
      document.source_text ||
      (await typedText(admin, ownerId, document));
    const chunks = toChunks(text, document.page_count);
    const vectors = await ai.embedDocument(
      chunks.map(({ content }) => content),
    );
    const { error: saveError } = await admin.rpc("save_chunks", {
      p_document: document.id,
      p_owner: ownerId,
      p_chunks: chunks.map((chunk, i) => ({
        ...chunk,
        embedding: vectors ? JSON.stringify(vectors[i]) : null,
      })),
    });
    if (saveError) throw new Error(`Saving chunks: ${saveError.message}`);
  }
}

/** A paper or syllabus that was typed by hand has no text, only its parts. */
async function typedText(
  admin: Admin,
  ownerId: string,
  { id, kind }: { id: string; kind: string },
) {
  const own = { document_id: id, owner_id: ownerId };
  if (kind === "paper") {
    const { data } = await admin
      .from("papers")
      .select("extracted_questions(number, body, marks, position)")
      .match(own)
      .order("position", { referencedTable: "extracted_questions" })
      .maybeSingle();
    return (data?.extracted_questions ?? [])
      .map(({ number, body, marks }) =>
        [number, body, marks === null ? null : `[${marks}]`]
          .filter(Boolean)
          .join(" "),
      )
      .join("\n");
  }
  const { data } = await admin
    .from("syllabi")
    .select("chapters(title, position, topics(title, position))")
    .match(own)
    .maybeSingle();
  const inOrder = <T extends { position: number }>(all: T[]) =>
    all.toSorted((a, b) => a.position - b.position);
  return inOrder(data?.chapters ?? [])
    .map(
      ({ title, topics }) =>
        `${title}: ${inOrder(topics)
          .map((topic) => topic.title)
          .join(", ")}`,
    )
    .join("\n");
}

/** Before the first question, so that it does not have to wait. */
export async function prepareSearch(
  admin: Admin,
  ownerId: string,
  subjectId: string | null,
) {
  try {
    const ai = aiFor(admin, ownerId, Date.now() + TIME_LIMIT_MS);
    await indexDocuments(admin, ownerId, subjectId, ai);
  } catch (cause) {
    // The next question tries again.
    console.error("Preparing the search failed:", cause);
  }
}
