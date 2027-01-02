import { expect, test, type Page } from "@playwright/test";
import { createHash, randomUUID } from "node:crypto";
import { USER_DAILY } from "../../src/lib/ai/limits";
import { field, inspect, logIn, text } from "../support/app";
import { watchForProblems } from "../support/page-checks";
import { testUsers } from "../support/users";

const users = testUsers();
const { admin } = users;
test.afterAll(() => users.cleanUp());
test.use({ contextOptions: { reducedMotion: "reduce" } });
test.describe.configure({ timeout: 120_000 });

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name }).filter({ visible: true });
const heading = (page: Page, name: string | RegExp) =>
  page.getByRole("heading", { name }).filter({ visible: true });
/** Only the messages: the sources in an answer are a list as well. */
const messages = (page: Page) =>
  page.locator('ol[aria-label="Messages"] > li').filter({ visible: true });

const NOTES = "A stack is last in, first out. Push and pop take constant time.";

/** A signed-in student at `path`, with one subject that has notes. */
async function start(
  page: Page,
  path: (subjectId: string) => string,
  { accepted = true, hasSubject = true, notes = NOTES } = {},
) {
  const user = await users.create();
  const now = new Date().toISOString();
  const owner_id = user.id;
  const must = <T>({
    data,
    error,
  }: {
    data: T;
    error: { message: string } | null;
  }) => {
    if (error) throw new Error(error.message);
    return data as NonNullable<T>;
  };
  must(
    await admin.from("profiles").insert({
      id: owner_id,
      role: "student",
      name: "Test Student",
      adult_confirmed_at: now,
      ai_notice_at: accepted ? now : null,
    }),
  );
  let subjectId = "";
  if (hasSubject) {
    subjectId = must(
      await admin
        .from("subjects")
        .insert({ owner_id, name: "Data Structures" })
        .select()
        .single(),
    ).id;
    if (notes) {
      must(
        await admin.from("documents").insert({
          owner_id,
          subject_id: subjectId,
          kind: "material",
          status: "ready",
          file_name: "Lecture 4.pdf",
          source_text: notes,
          page_count: 1,
          sha256: createHash("sha256").update(randomUUID()).digest("hex"),
        }),
      );
    }
  }
  const target = path(subjectId);
  await page.goto(`/login?next=${encodeURIComponent(target)}`);
  await logIn(page, user);
  await expect(page).toHaveURL(target);
  return { user, subjectId };
}

const newChat = (subjectId: string) =>
  `/student/tutor/${randomUUID()}?subject=${subjectId}`;

async function ask(page: Page, question: string) {
  await field(page, "Your question").fill(question);
  await button(page, "Send").click();
}

test("notes are added, and the tutor cites them", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const problems = watchForProblems(page);
  await start(page, (id) => `/student/subjects/${id}`, { notes: "" });
  await expect(heading(page, "Notes")).toBeVisible();
  await expect(heading(page, "AI tutor")).toHaveCount(0);
  await text(page, "Paste or type notes").click();
  await field(page, "Text of the notes").fill(NOTES);
  await button(page, "Use this text").last().click();
  await expect(page).toHaveURL(/\/student\/documents\//);
  await expect(text(page, /The tutor can use these notes/)).toBeVisible();
  await expect(text(page, NOTES)).toBeVisible();
  await inspect(page, "notes");

  await button(page, "Ask the tutor").click();
  await expect(heading(page, "New chat")).toBeVisible();
  await expect(button(page, "Send")).toBeDisabled();
  await inspect(page, "tutor-new");

  await ask(page, "What is a stack?");
  await expect(
    text(page, /Your material says: A stack is last in/),
  ).toBeVisible();
  await expect(
    text(page, `Requests left today: ${USER_DAILY.tutor - 1} of`),
  ).toBeVisible();
  await page
    .getByRole("region", { name: "Sources" })
    .getByText("Pasted notes")
    .click();
  await expect(page.getByRole("blockquote")).toHaveText(NOTES);
  await inspect(page, "tutor-answer");
  await button(page, "Copy").click();
  await expect(button(page, "Copied")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  // Windows changes the line breaks.
  expect(copied.replaceAll("\r", "")).toMatch(
    /constant time\. \[1\]\n\nSources\n\[1\] Pasted notes$/,
  );

  await ask(page, "Who won the football match?");
  await expect(text(page, /^General knowledge: no source/)).toBeVisible();

  // A new answer replaces the last one, and everything is still there later.
  await button(page, "New answer").click();
  await expect(button(page, "Stop")).toBeVisible();
  await expect(button(page, "New answer")).toBeVisible();
  await expect(
    messages(page).filter({ has: button(page, "Copy") }),
  ).toHaveCount(2);
  await page.reload();
  await expect(heading(page, "What is a stack?")).toBeVisible();
  await expect(page.getByRole("region", { name: "Sources" })).toContainText(
    "Pasted notes",
  );
  await expect(
    messages(page).filter({ has: button(page, "Copy") }),
  ).toHaveCount(2);

  await page.getByRole("link", { name: "← AI tutor" }).click();
  await expect(heading(page, "Your chats")).toBeVisible();
  await inspect(page, "tutor-chats");
  await page.getByRole("link", { name: /What is a stack\?/ }).click();
  await button(page, "Delete chat").click();
  await button(page, "Yes, delete").click();
  await expect(heading(page, "New chat")).toBeVisible();
  await expect(heading(page, "Your chats")).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("math, Bangla, code and tables are drawn, and HTML is not", async ({
  page,
}) => {
  const outside: string[] = [];
  page.on("request", (request) => {
    if (/spy|hacked/.test(request.url())) outside.push(request.url());
  });
  const problems = watchForProblems(page);
  await start(page, newChat);
  await ask(page, "[mock:rich] stack");
  await expect(button(page, "New answer")).toBeVisible();
  const answer = messages(page).last();
  await expect(
    answer.getByRole("heading", { name: "নিউটনের সূত্র" }),
  ).toBeVisible();
  // Two in the text, one in the table and one on its own line.
  await expect(answer.locator(".katex")).toHaveCount(4);
  await expect(answer.locator(".katex-error")).toHaveCount(0);
  await expect(answer.locator(".katex-display")).toHaveCount(1);
  await expect(answer.getByRole("table")).toBeVisible();
  await expect(answer.locator("pre")).toContainText("/* [S1] stays as code */");
  // The invented source is gone, and the real one is listed.
  await expect(answer).not.toContainText("S99");
  await expect(answer.getByRole("region", { name: "Sources" })).toContainText(
    "Lecture 4.pdf, page 1",
  );
  await expect(answer.locator("script, img, a[href*=example]")).toHaveCount(0);
  expect(await page.evaluate(() => "hacked" in window)).toBe(false);
  expect(outside).toEqual([]);
  await inspect(page, "tutor-rich");
  expect(problems).toEqual([]);
});

test("an answer can be stopped", async ({ page }) => {
  await start(page, newChat);
  await ask(page, "[mock:slow]");
  await expect(text(page, /word word word/)).toBeVisible();
  await button(page, "Stop").click();
  await expect(text(page, "You stopped this answer")).toBeVisible();
  await expect(button(page, "New answer")).toBeVisible();
  // The server has stopped too: after a while it still has only a part.
  await expect(async () => {
    await page.reload();
    await expect(text(page, "You stopped this answer")).toBeVisible({
      timeout: 3_000,
    });
  }).toPass({ timeout: 30_000 });
  const words = (await messages(page).last().innerText()).match(/word/g);
  expect(words!.length).toBeLessThan(500);
});

test("a question that was sent offline is not lost", async ({
  page,
  context,
}) => {
  await start(page, newChat);
  await ask(page, "What is a stack?");
  // A new chat gets its title and its button without a reload.
  await expect(heading(page, "What is a stack?")).toBeVisible();
  await expect(button(page, "Delete chat")).toBeVisible();
  await context.setOffline(true);
  await ask(page, "Is push fast?");
  await expect(text(page, "The connection was lost")).toBeVisible();
  await context.setOffline(false);
  await button(page, "Try again").click();
  await expect(messages(page)).toHaveCount(4);
  await page.reload();
  await expect(messages(page)).toHaveCount(4);
  await expect(messages(page).nth(0)).toContainText("What is a stack?");
  await expect(messages(page).nth(2)).toContainText("Is push fast?");
});

test("a busy AI and a used-up day are explained", async ({ page }) => {
  const { user } = await start(page, newChat);
  await ask(page, "[mock:busy]");
  await expect(text(page, "AI is busy")).toBeVisible();
  await expect(button(page, "Try again")).toBeVisible();
  await inspect(page, "tutor-busy");
  // The question is saved without an answer.
  await page.reload();
  await expect(text(page, "This question has no answer yet")).toBeVisible();

  const { error } = await admin.from("ai_usage").insert(
    Array.from({ length: USER_DAILY.tutor }, () => ({
      user_id: user.id,
      feature: "tutor",
      model: "test",
      status: "success" as const,
    })),
  );
  expect(error).toBeNull();
  await ask(page, "One more?");
  await expect(
    text(page, "You have used today's tutor requests"),
  ).toBeVisible();
  await expect(
    text(page, `Requests left today: 0 of ${USER_DAILY.tutor}`),
  ).toBeVisible();
  await inspect(page, "tutor-quota");
});

test("without a subject or the notice, the next step is clear", async ({
  page,
}) => {
  await start(page, () => "/student/tutor", { hasSubject: false });
  await expect(text(page, "No subjects yet")).toBeVisible();
  await inspect(page, "tutor-empty");
  await page.context().clearCookies();

  await start(page, newChat, { accepted: false });
  await expect(heading(page, "Before you use AI")).toBeVisible();
  await expect(field(page, "Your question")).toHaveCount(0);
  await inspect(page, "tutor-notice");
  await button(page, "I understand").click();
  await expect(field(page, "Your question")).toBeVisible();
});

test("quick prompts come from the 5-star topics", async ({ page }) => {
  const { user, subjectId } = await start(page, () => "/student/tutor");
  const owner_id = user.id;
  const one = async <T>(
    query: PromiseLike<{ data: T; error: { message: string } | null }>,
  ) => {
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return data as NonNullable<T>;
  };
  const syllabus = await one(
    admin
      .from("syllabi")
      .insert({ owner_id, subject_id: subjectId })
      .select()
      .single(),
  );
  const chapter = await one(
    admin
      .from("chapters")
      .insert({ owner_id, syllabus_id: syllabus.id, position: 0, title: "All" })
      .select()
      .single(),
  );
  const topics = await one(
    admin
      .from("topics")
      .insert([
        { owner_id, chapter_id: chapter.id, position: 0, title: "Stacks" },
        { owner_id, chapter_id: chapter.id, position: 1, title: "Graphs" },
      ])
      .select(),
  );
  const paper = await one(
    admin
      .from("papers")
      .insert({ owner_id, subject_id: subjectId, year: 2024 })
      .select()
      .single(),
  );
  const question = await one(
    admin
      .from("extracted_questions")
      .insert({
        owner_id,
        paper_id: paper.id,
        body: "Define a stack.",
        matched_syllabus_id: syllabus.id,
      })
      .select()
      .single(),
  );
  await one(
    admin
      .from("question_topics")
      .insert({
        owner_id,
        question_id: question.id,
        topic_id: topics.find(({ title }) => title === "Stacks")!.id,
        confidence: 1,
        confirmed: true,
      })
      .select(),
  );

  await button(page, "Data Structures").click();
  await expect(button(page, "Explain simply: Stacks")).toBeVisible();
  await expect(button(page, /Graphs/)).toHaveCount(0);
  await page.getByRole("radio", { name: "Quiz me" }).click();
  await inspect(page, "tutor-prompts");
  await button(page, "Quiz me: Stacks").click();
  await expect(text(page, "Quiz me on this topic: Stacks")).toBeVisible();
  await expect(text(page, /Your material says/)).toBeVisible();
});
