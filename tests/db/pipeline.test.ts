import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { processDocument } from "@/lib/documents/pipeline";
import type { Database } from "@/lib/supabase/database.types";
import {
  onboard,
  signIn,
  testUsers,
  type Client,
  type TestUser,
} from "../support/users";

type Insert = Database["public"]["Tables"]["documents"]["Insert"];

const users = testUsers();
const { admin } = users;
let owner: TestUser;
let client: Client;
let stranger: Client;
let subjectId: string;

const hash = (data: string | Uint8Array) =>
  createHash("sha256").update(data).digest("hex");

beforeAll(async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  owner = await users.create();
  client = await signIn(owner);
  await onboard(client, "student");
  stranger = await signIn(await users.create());
  await onboard(stranger, "student");
  const { data } = await client
    .from("subjects")
    .insert({ owner_id: owner.id, name: "Data Structures" })
    .select()
    .single();
  subjectId = data?.id ?? "";
}, 60_000);
afterAll(() => users.cleanUp(), 60_000);

async function add(row: Partial<Insert>) {
  const { data, error } = await client
    .from("documents")
    .insert({
      owner_id: owner.id,
      subject_id: subjectId,
      kind: "paper",
      file_name: "test",
      sha256: hash(randomUUID()),
      ...row,
    })
    .select()
    .single();
  if (error) throw error;
  return data.id;
}

/** Uploads real bytes under a type that Storage accepts. */
async function addFile(
  bytes: Uint8Array<ArrayBuffer>,
  row: Partial<Insert> = {},
) {
  const storage_path = `${owner.id}/${randomUUID()}.pdf`;
  const { error } = await client.storage
    .from("documents")
    .upload(storage_path, new Blob([bytes], { type: "application/pdf" }));
  if (error) throw error;
  return add({ storage_path, sha256: hash(bytes), ...row });
}
const fixture = (name: string) =>
  new Uint8Array(readFileSync(`tests/fixtures/${name}`));

const get = async (id: string) => {
  const { data, error } = await admin
    .from("documents")
    .select()
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
};
const process = async (id: string) => {
  await processDocument(admin, owner.id, id);
  return get(id);
};

describe("reading", () => {
  it.concurrent.each([
    ["paper.pdf", "Final Examination 2023", 2023, "Define a stack."],
    // The mock sees no pixels, so these two show the route, not the reading.
    ["scan.jpg", "Final Examination 2022", null, "Define a stack."],
    [
      "bangla-paper.pdf",
      "বার্ষিক পরীক্ষা ২০২৪",
      2024,
      "নিউটনের গতির দ্বিতীয় সূত্রটি লেখ।",
    ],
  ])("%s becomes a draft to review", async (name, text, year, body) => {
    const row = await process(await addFile(fixture(name)));
    expect(row).toMatchObject({
      status: "review",
      page_count: 1,
      error_code: null,
    });
    expect(row.extracted_text).toContain(text);
    expect(row.draft).toMatchObject({ year });
    expect((row.draft as { questions: object[] }).questions[0]).toMatchObject({
      body,
    });
  });

  it.concurrent.each([
    ["password", fixture("protected.pdf")],
    ["corrupt", new TextEncoder().encode("%PDF-1.4 broken")],
    ["wrong_type", new TextEncoder().encode("<html>not a pdf</html>")],
  ])("fails with a clear reason: %s", async (code, bytes) => {
    expect(await process(await addFile(new Uint8Array(bytes)))).toMatchObject({
      status: "failed",
      error_code: code,
    });
  });

  it.concurrent(
    "fails if the file is missing or is not the registered one",
    async () => {
      const missing = await add({ storage_path: `${owner.id}/none.pdf` });
      expect((await process(missing)).error_code).toBe("missing_file");
      const bytes = new TextEncoder().encode("%PDF-1.4 other");
      const swapped = await addFile(bytes, { sha256: hash("something else") });
      expect((await process(swapped)).error_code).toBe("corrupt");
    },
  );

  it.concurrent.each([
    ["ai_busy", "[mock:busy]"],
    ["ai_invalid", "[mock:malformed]"],
    ["nothing_found", "[mock:nothing]"],
    ["too_long", "x".repeat(60_001)],
  ])("survives AI trouble: %s", async (code, source_text) => {
    expect(await process(await add({ source_text }))).toMatchObject({
      status: "failed",
      error_code: code,
      draft: null,
    });
  });
});

describe("one worker at a time", () => {
  it("parallel workers process a document once", async () => {
    const id = await add({ source_text: "One at a time" });
    const claims = await Promise.all(
      Array.from({ length: 5 }, () =>
        admin.rpc("claim_document", { p_document: id, p_owner: owner.id }),
      ),
    );
    expect(claims.flatMap(({ data }) => data)).toHaveLength(1);
    // Somebody is working on it, so this one leaves it alone.
    expect((await process(id)).status).toBe("structuring");
  });

  it("continues a stopped job from its last saved step", async () => {
    // The file does not exist: reading it again would fail.
    const id = await add({
      storage_path: `${owner.id}/gone.pdf`,
      extracted_text: "Final 2023",
      status: "structuring",
      processing_started_at: new Date(Date.now() - 3_600_000).toISOString(),
    });
    expect(await process(id)).toMatchObject({
      status: "review",
      draft: { year: 2023 },
    });
  });

  it("gives up on a file that stopped three workers, until the next retry", async () => {
    const id = await add({ source_text: "Stops every worker", attempts: 3 });
    expect(await process(id)).toMatchObject({
      status: "failed",
      error_code: "crashed",
      processing_started_at: null,
    });
    // What "Try again" does.
    await client
      .from("documents")
      .update({ status: "uploaded", attempts: 0 })
      .eq("id", id);
    expect((await process(id)).status).toBe("review");
  });

  it("does not touch another person's document or a finished one", async () => {
    const id = await add({ source_text: "Mine" });
    await processDocument(admin, randomUUID(), id);
    expect((await get(id)).status).toBe("uploaded");
    await admin.from("documents").update({ status: "ready" }).eq("id", id);
    expect((await process(id)).status).toBe("ready");
  });
});

describe("saving a review", () => {
  const QUESTIONS = [
    { number: "1", body: "One", type: "mcq", marks: 1.5 },
    { number: null, body: "দুই", type: null, marks: null },
  ];
  const paper = { examName: null, year: null, questions: QUESTIONS };
  const review = (row: Partial<Insert> = {}) =>
    add({ source_text: "", status: "review", draft: {}, ...row });

  it("saves a paper once, with unknown values left unknown", async () => {
    const id = await review();
    const save = () =>
      client.rpc("save_paper", { p_document: id, p_draft: paper });
    const results = await Promise.all([save(), save()]);
    expect(results.map(({ error }) => error)).toEqual([null, null]);
    const { data } = await client
      .from("papers")
      .select("year, extracted_questions(number, body, type, marks)")
      .eq("document_id", id);
    expect(data).toEqual([
      { year: null, extracted_questions: expect.arrayContaining(QUESTIONS) },
    ]);
    expect(await get(id)).toMatchObject({ status: "ready", draft: null });
  });

  it("saves all of a paper or nothing", async () => {
    const id = await review();
    for (const questions of [[], [...QUESTIONS, { body: "", marks: -1 }]]) {
      const { error } = await client.rpc("save_paper", {
        p_document: id,
        p_draft: { ...paper, questions },
      });
      expect(error?.code).toBe("23514");
    }
    const { data } = await client.from("papers").select().eq("document_id", id);
    expect(data).toEqual([]);
    expect((await get(id)).status).toBe("review");
  });

  it("a first syllabus creates its subject, and the next one is version 2", async () => {
    const draft = {
      subjectName: "Physics",
      chapters: [
        { title: "Heat", topics: ["First law", "Entropy"] },
        { title: "গতি", topics: ["ভরবেগ"] },
      ],
    };
    const save = async (subject_id: string | null) => {
      const id = await review({ kind: "syllabus", subject_id });
      return client.rpc("save_syllabus", { p_document: id, p_draft: draft });
    };
    const { data: created, error } = await save(null);
    expect(error).toBeNull();
    expect((await save(created)).data).toBe(created);
    const { data } = await client
      .from("syllabi")
      .select("version, chapters(title, position, topics(title, position))")
      .eq("subject_id", created ?? "")
      .order("version")
      .order("position", { referencedTable: "chapters" });
    expect(data?.map(({ version }) => version)).toEqual([1, 2]);
    expect(data?.[0]?.chapters).toMatchObject([
      {
        title: "Heat",
        position: 0,
        topics: [{ position: 0 }, { position: 1 }],
      },
      { title: "গতি", position: 1, topics: [{ title: "ভরবেগ" }] },
    ]);
  });

  it("refuses strangers, the wrong kind and unfinished documents", async () => {
    const id = await review();
    const args = { p_document: id, p_draft: paper };
    expect((await stranger.rpc("save_paper", args)).error?.code).toBe("P0002");
    expect((await client.rpc("save_syllabus", args)).error?.code).toBe("P0002");
    const waiting = await add({ source_text: "Not read yet" });
    expect(
      (await client.rpc("save_paper", { ...args, p_document: waiting })).error
        ?.code,
    ).toBe("55000");
  });
});
