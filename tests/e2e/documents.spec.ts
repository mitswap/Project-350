import { expect, test, type FileChooser, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { field, inspect, logIn, main, text } from "../support/app";
import { watchForProblems } from "../support/page-checks";
import { testUsers } from "../support/users";

const users = testUsers();
test.afterAll(() => users.cleanUp());
test.use({ contextOptions: { reducedMotion: "reduce" } });
test.describe.configure({ timeout: 120_000 });

const fixture = (name: string) => `tests/fixtures/${name}`;
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name }).filter({ visible: true });
const heading = (page: Page, name: string | RegExp) =>
  page.getByRole("heading", { name }).filter({ visible: true });
/** The exact label: "question 2" is also the name of a group. */
const box = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true });
/**
 * Clicks the button as a student does. Filling the hidden input directly would do
 * nothing on a fast computer, where the page is not listening yet.
 */
async function choosePapers(
  page: Page,
  files: Parameters<FileChooser["setFiles"]>[0],
) {
  await expect(async () => {
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser", { timeout: 3_000 }),
      button(page, "Choose files").click(),
    ]);
    await chooser.setFiles(files);
  }).toPass({ timeout: 30_000 });
}

/** A signed-in student, with a subject if `subject` is given. */
async function start(page: Page, { subject = "", accepted = true } = {}) {
  const user = await users.create();
  const now = new Date().toISOString();
  const { error } = await users.admin.from("profiles").insert({
    id: user.id,
    role: "student",
    name: "Test Student",
    adult_confirmed_at: now,
    ai_notice_at: accepted ? now : null,
  });
  if (error) throw error;
  let path = "/student";
  if (subject) {
    const { data } = await users.admin
      .from("subjects")
      .insert({ owner_id: user.id, name: subject })
      .select()
      .single();
    path = `/student/subjects/${data?.id}`;
  }
  await page.goto(`/login?next=${path}`);
  await logIn(page, user);
  await expect(page).toHaveURL(path);
  await expect(heading(page, subject || "Hello, Test Student")).toBeVisible();
  return { user, path };
}

test("a first upload: notice, text PDF, review, save and delete", async ({
  page,
}) => {
  await start(page, { accepted: false });
  const problems = watchForProblems(page);
  await expect(text(page, "No subjects yet")).toBeVisible();
  await expect(text(page, "Sample mode.")).toBeVisible();
  await inspect(page, "student-empty");

  await button(page, "Add subject").click();
  await expect(text(page, "Name the subject.")).toBeVisible();
  await field(page, "Subject name").fill("Data Structures");
  await button(page, "Add subject").click();
  await expect(heading(page, "Data Structures")).toBeVisible();

  // No upload before the notice about AI is accepted.
  await expect(page.getByLabel("Syllabus file")).toHaveCount(0);
  // Typing uses no AI, so it needs no notice.
  await expect(button(page, /type it by hand/).first()).toBeVisible();
  await inspect(page, "subject-notice");
  await button(page, "I understand").click();
  await expect(text(page, "Add question papers")).toBeVisible();
  await inspect(page, "subject-empty");

  await choosePapers(page, fixture("paper.pdf"));
  await expect(page).toHaveURL(/\/student\/documents\//);
  await expect(heading(page, "Questions (3)")).toBeVisible();
  await expect(field(page, "Year")).toHaveValue("2023");
  // Marks that are not printed stay unknown.
  await expect(field(page, "Marks").last()).toHaveValue("");
  await inspect(page, "review-paper");

  await button(page, "Join above: question 2").click();
  await expect(heading(page, "Questions (2)")).toBeVisible();
  await expect(field(page, "Marks").first()).toHaveValue("7");
  await button(page, "Undo").click();
  await expect(heading(page, "Questions (3)")).toBeVisible();

  const last = page.getByRole("group", { name: "question 3" });
  await last
    .getByLabel("Question", { exact: true })
    .fill("Explain merge sort. Give an example.");
  await last
    .getByLabel("Question", { exact: true })
    .evaluate((area: HTMLTextAreaElement) => {
      area.setSelectionRange(0, 0);
    });
  await button(page, "Split question 3").click();
  await expect(text(page, /Click in the text where/)).toBeVisible();
  await last
    .getByLabel("Question", { exact: true })
    .evaluate((area: HTMLTextAreaElement) => {
      area.setSelectionRange(20, 20);
    });
  await button(page, "Split question 3").click();
  await expect(heading(page, "Questions (4)")).toBeVisible();
  await button(page, "Delete question 4").click();
  await button(page, "Add a question").click();
  await field(page, "Marks").last().fill("many");
  await button(page, "Save this paper").click();
  await expect(text(page, "Marks must be a number.")).toBeVisible();
  await expect(text(page, "Write the question, or delete it.")).toBeVisible();
  await inspect(page, "review-errors");
  await field(page, "Marks").last().fill("১০");
  await box(page, "Question").last().fill("বাইনারি ট্রি কী?");

  // The edits survive a reload before they are saved for good.
  await expect(text(page, "Your edits are saved as a draft.")).toBeVisible();
  await expect
    .poll(async () => {
      await page.reload();
      return box(page, "Question").last().inputValue();
    })
    .toBe("বাইনারি ট্রি কী?");
  await button(page, "Save this paper").click();
  await expect(text(page, "The paper is saved.")).toBeVisible();
  await expect(text(page, "4 questions, 2023")).toBeVisible();
  await inspect(page, "subject-with-paper");

  await choosePapers(page, fixture("paper.pdf"));
  await expect(text(page, "already added this one")).toBeVisible();
  await page.getByRole("link", { name: "Open it" }).click();
  await expect(text(page, "10 marks")).toBeVisible();
  await inspect(page, "saved-paper");

  await button(page, "Delete only the file").click();
  await button(page, "Yes, delete").click();
  await expect(text(page, "The file is deleted.")).toBeVisible();
  await expect(text(page, "10 marks")).toBeVisible();
  await button(page, "Delete paper").click();
  await button(page, "Yes, delete").click();
  await expect(text(page, "No papers yet")).toBeVisible();
  await expect(text(page, /Storage used: 0.0 MB/)).toBeVisible();
  expect(problems).toEqual([]);
});

test("closing the browser does not lose a scan or a Bangla paper", async ({
  page,
}) => {
  const { user, path } = await start(page, { subject: "Physics" });
  await choosePapers(page, [fixture("scan.jpg"), fixture("bangla-paper.pdf")]);
  await expect(
    page.getByRole("link", { name: "See its progress" }),
  ).toHaveCount(2);
  const context = page.context();
  await page.close();

  const statuses = async () =>
    (
      await users.admin
        .from("documents")
        .select("status")
        .eq("owner_id", user.id)
    ).data?.map(({ status }) => status);
  await expect
    .poll(statuses, { timeout: 60_000 })
    .toEqual(["review", "review"]);

  const tab = await context.newPage();
  const save = async (file: string, question: string) => {
    await tab.goto(path);
    await tab.getByRole("link", { name: file }).click();
    await expect(box(tab, "Question").first()).toHaveValue(question);
    await button(tab, "Save this paper").click();
    await expect(text(tab, "The paper is saved.")).toBeVisible();
  };
  await save("scan.jpg", "Define a stack.");
  await save("bangla-paper.pdf", "নিউটনের গতির দ্বিতীয় সূত্রটি লেখ।");
  await inspect(tab, "subject-bangla");
  await expect.poll(statuses).toEqual(["ready", "ready"]);
});

test("a job whose server was stopped continues when the page opens", async ({
  page,
}) => {
  const { user, path } = await start(page, { subject: "Physics" });
  const { data } = await users.admin
    .from("documents")
    .insert({
      owner_id: user.id,
      subject_id: path.split("/").at(-1),
      kind: "paper",
      file_name: "Stopped.pdf",
      storage_path: `${user.id}/gone.pdf`,
      sha256: "a".repeat(64),
      status: "structuring",
      extracted_text: "Final 2023",
      processing_started_at: new Date(Date.now() - 3_600_000).toISOString(),
    })
    .select()
    .single();
  await page.goto(`/student/documents/${data?.id}`);
  await expect(text(page, "Finding the parts…")).toBeVisible();
  await inspect(page, "progress");
  await expect(heading(page, "Questions (3)")).toBeVisible();
});

test("a syllabus makes a subject, pasted or typed by hand", async ({
  page,
}) => {
  await start(page);
  const problems = watchForProblems(page);
  await text(page, "Paste or type a syllabus").click();
  await button(page, "Use this text").click();
  await expect(text(page, "Paste at least a few lines.")).toBeVisible();
  await field(page, "Text of the syllabus").fill(
    "পদার্থবিজ্ঞান সিলেবাস: গতিবিদ্যা, নিউটনের সূত্র, ভরবেগ, তাপ",
  );
  await button(page, "Use this text").click();
  await expect(field(page, "Subject name")).toHaveValue("পদার্থবিজ্ঞান");
  await expect(heading(page, "Chapters (2)")).toBeVisible();
  await inspect(page, "review-syllabus");
  await field(page, "Topics").first().press("Control+End");
  await field(page, "Topics").first().pressSequentially("\nকাজ ও শক্তি");
  await button(page, "Save this syllabus").click();
  await expect(text(page, "The syllabus is saved.")).toBeVisible();
  await expect(heading(page, "পদার্থবিজ্ঞান")).toBeVisible();
  await expect(text(page, "In use: 2 chapters, 4 topics")).toBeVisible();

  await text(page, "Replace the syllabus").click();
  await text(page, "Paste or type a syllabus").click();
  await button(page, "Type it step by step").first().click();
  await expect(heading(page, "Chapters (0)")).toBeVisible();
  await button(page, "Save this syllabus").click();
  await expect(text(page, /Add at least one chapter/)).toBeVisible();
  await button(page, "Add a chapter").click();
  await box(page, "Chapter").fill("আলো");
  await field(page, "Topics").fill("প্রতিফলন\nপ্রতিসরণ");
  await button(page, "Save this syllabus").click();
  await expect(text(page, "In use: 1 chapter, 2 topics")).toBeVisible();
  await expect(text(page, "Older version: 2 chapters, 4 topics")).toBeVisible();
  await page.getByRole("link", { name: /In use/ }).click();
  await expect(text(page, "প্রতিসরণ")).toBeVisible();
  await inspect(page, "saved-syllabus");
  expect(problems).toEqual([]);
});

test("bad files are explained", async ({ page }) => {
  const { user, path } = await start(page, { subject: "Physics" });
  const pdf = (name: string, buffer: Buffer) => ({
    name,
    mimeType: "application/pdf",
    buffer,
  });

  // Refused before anything is uploaded.
  await choosePapers(page, [
    pdf("notes.pdf", Buffer.from("Only text, renamed to .pdf")),
    pdf("empty.pdf", Buffer.alloc(0)),
    pdf("huge.pdf", Buffer.alloc(10_485_761, "%PDF-1.4")),
  ]);
  await expect(text(page, /This type of file does not work/)).toBeVisible();
  await expect(text(page, /This file is empty/)).toBeVisible();
  await expect(text(page, /This file is too large/)).toBeVisible();
  await inspect(page, "upload-errors");
  const { data: stored } = await users.admin.storage
    .from("documents")
    .list(user.id);
  expect(stored).toEqual([]);

  // Found out while reading.
  const damaged = pdf("damaged.pdf", Buffer.from("%PDF-1.4 and no more"));
  for (const [file, title] of [
    [
      pdf("locked.pdf", readFileSync(fixture("protected.pdf"))),
      "This PDF has a password",
    ],
    [damaged, "This file is damaged"],
  ] as const) {
    await page.goto(path);
    await choosePapers(page, file);
    await expect(text(page, title)).toBeVisible({ timeout: 30_000 });
    await expect(button(page, "Try again")).toHaveCount(0);
  }
  await inspect(page, "failed-file");
});

test("AI trouble is explained, and the student can go on by hand", async ({
  page,
}) => {
  const { path } = await start(page, { subject: "Physics" });
  for (const [words, title] of [
    ["[mock:busy] and some more text", "AI is busy"],
    ["[mock:nothing] and some more text", "Nothing was found in this file"],
    [
      "[mock:malformed] and some more text",
      "AI could not read this file properly",
    ],
  ] as const) {
    await page.goto(path);
    await text(page, "Paste or type a paper").click();
    await field(page, "Text of the paper").fill(words);
    await button(page, "Use this text").last().click();
    await expect(text(page, title)).toBeVisible({ timeout: 30_000 });
  }
  await inspect(page, "failed-ai");
  await button(page, "Try again").click();
  await expect(main(page).getByRole("status").first()).toBeVisible();
  await expect(button(page, "Type it by hand")).toBeVisible({
    timeout: 30_000,
  });
  await button(page, "Type it by hand").click();
  await expect(heading(page, "Questions (0)")).toBeVisible();
});

test("nobody can open another student's subject or document", async ({
  page,
}) => {
  const owner = await users.create();
  const { admin } = users;
  await admin.from("profiles").insert({
    id: owner.id,
    role: "student",
    name: "Owner",
    adult_confirmed_at: new Date().toISOString(),
  });
  const { data: subject } = await admin
    .from("subjects")
    .insert({ owner_id: owner.id, name: "Private subject" })
    .select()
    .single();
  const { data: document } = await admin
    .from("documents")
    .insert({
      owner_id: owner.id,
      subject_id: subject?.id,
      kind: "paper",
      file_name: "Private paper",
      source_text: "Private text",
      sha256: "b".repeat(64),
    })
    .select()
    .single();
  await start(page);
  for (const path of [
    `/student/subjects/${subject?.id}`,
    `/student/documents/${document?.id}`,
    "/student/documents/not-an-id",
  ]) {
    await page.goto(path);
    await expect(
      heading(page, "This page is not in the syllabus"),
    ).toBeVisible();
    await expect(page.getByText("Private")).toHaveCount(0);
  }
});
