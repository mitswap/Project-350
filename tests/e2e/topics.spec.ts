import { expect, test, type Page } from "@playwright/test";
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
const card = (page: Page, title: string) =>
  page
    .locator("details", { has: page.locator("summary", { hasText: title }) })
    .filter({ visible: true });
/** Exactly one card: while it moves to another group, the old one still fades out. */
const expectStars = (page: Page, title: string, label: string) =>
  expect
    .poll(
      () =>
        card(page, title)
          .locator("summary")
          .getByRole("img")
          .evaluateAll((all) => all.map((one) => one.ariaLabel)),
      { timeout: 30_000 },
    )
    .toEqual([label]);
/** The exact label: "Topic" is also the start of other names. */
const select = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true });

type Exam = { year: number | null; questions: [string, number | null][] };
const EXAMS: Exam[] = [
  {
    year: 2022,
    questions: [
      ["Define a stack.", 5],
      ["Explain merge sort with an example.", 10],
    ],
  },
  {
    year: 2023,
    questions: [
      ["Compare a stack with a queue.", 5],
      ["Trace merge sort on 7, 2, 9, 4.", 10],
    ],
  },
  {
    year: 2024,
    questions: [
      ["নিউটনের সূত্র ব্যাখ্যা কর।", 5],
      ["Trace merge sort on 3, 1, 2. [mock:unsure]", 10],
    ],
  },
];
const CHAPTERS = [
  { title: "Linear structures", topics: ["Stacks and queues", "Linked lists"] },
  { title: "Algorithms", topics: ["Merge sort", "Graph traversal"] },
];

async function must<T>(
  query: PromiseLike<{ data: T; error: { message: string } | null }>,
) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}

/** A signed-in student on the topics page of a subject with saved papers. */
async function start(
  page: Page,
  {
    exams = EXAMS,
    chapters = CHAPTERS,
    accepted = true,
  }: { exams?: Exam[]; chapters?: typeof CHAPTERS; accepted?: boolean } = {},
) {
  const user = await users.create();
  const now = new Date().toISOString();
  const owner_id = user.id;
  await must(
    admin.from("profiles").insert({
      id: owner_id,
      role: "student",
      name: "Test Student",
      adult_confirmed_at: now,
      ai_notice_at: accepted ? now : null,
    }),
  );
  const subject = await must(
    admin
      .from("subjects")
      .insert({ owner_id, name: "Data Structures" })
      .select()
      .single(),
  );
  const subject_id = subject.id;
  if (chapters.length > 0) {
    const syllabus = await must(
      admin.from("syllabi").insert({ owner_id, subject_id }).select().single(),
    );
    for (const [position, { title, topics }] of chapters.entries()) {
      const chapter = await must(
        admin
          .from("chapters")
          .insert({ owner_id, syllabus_id: syllabus.id, position, title })
          .select()
          .single(),
      );
      await must(
        admin.from("topics").insert(
          topics.map((topic, i) => ({
            owner_id,
            chapter_id: chapter.id,
            position: i,
            title: topic,
          })),
        ),
      );
    }
  }
  for (const { year, questions } of exams) {
    const paper = await must(
      admin
        .from("papers")
        .insert({ owner_id, subject_id, year, exam_name: "Final" })
        .select()
        .single(),
    );
    await must(
      admin.from("extracted_questions").insert(
        questions.map(([body, marks], position) => ({
          owner_id,
          paper_id: paper.id,
          position,
          number: String(position + 1),
          body,
          type: "short" as const,
          marks,
        })),
      ),
    );
  }
  const path = `/student/subjects/${subject_id}/topics`;
  await page.goto(`/login?next=${path}`);
  await logIn(page, user);
  await expect(page).toHaveURL(path);
  await expect(heading(page, "Topics and stars")).toBeVisible();
  return { user, path, subjectId: subject_id };
}

test("questions are matched, rated, explained and corrected", async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await start(page);
  await expect(heading(page, "Questions to check (2)")).toBeVisible({
    timeout: 30_000,
  });
  await expect(text(page, /Matching questions to topics/)).toHaveCount(0);
  await expect(text(page, /They do not predict the exam/)).toBeVisible();
  // Two of three papers each. 10 + 10 marks are the highest.
  await expectStars(page, "Merge sort", "4 out of 5 stars");
  await expectStars(page, "Graph traversal", "Not seen yet");
  await inspect(page, "topics");

  // Accepting AI's guess: three of three papers.
  await heading(page, /Questions to check/).click();
  await expect(text(page, "AI suggests")).toBeVisible();
  await inspect(page, "topics-to-check");
  await button(page, /^Yes, that is right/).click();
  await expect(text(page, /^Saved under Merge sort/)).toBeVisible();
  await expectStars(page, "Merge sort", "5 out of 5 stars");

  // AI found no topic for the other one, and there is none.
  await button(page, /^Choose topic/).click();
  await select(page, "Topic").selectOption({ label: "Not in the syllabus" });
  await button(page, "Save topic").click();
  await expect(heading(page, "Not in the syllabus (1)")).toBeVisible();
  await expect(heading(page, /Questions to check/)).toHaveCount(0);

  // The rating names its questions, and one of them moves to another topic.
  await card(page, "Stacks and queues").locator("summary").click();
  await expect(text(page, "Define a stack.")).toBeVisible();
  await expect(text(page, "Final 2022")).toBeVisible();
  await expect(text(page, /In 2 of 3 papers, worth 10 marks/)).toBeVisible();
  await inspect(page, "topics-why");
  await button(page, /^Change topic: question 1 of Final 2022/).click();
  await select(page, "Topic").selectOption({ label: "Linked lists" });
  await button(page, "Save topic").click();
  await expect(text(page, /^Saved under Linked lists/)).toBeInViewport();
  // The card moves to the group of its new rating: 0.2 + 0.0417 + 0.05.
  await expectStars(page, "Stacks and queues", "2 out of 5 stars");
  await card(page, "Stacks and queues").locator("summary").click();
  await expect(text(page, /In 1 of 3 papers, worth 5 marks/)).toHaveCount(1);
  // One of three papers, the oldest, and 5 of 30 marks: 0.2 + 0.0417 + 0.025.
  await expectStars(page, "Linked lists", "2 out of 5 stars");
  expect(problems).toEqual([]);
});

test("saving a paper starts its matching, and deleting it ends its stars", async ({
  page,
}) => {
  const { user, path, subjectId } = await start(page, { exams: [] });
  const document = await must(
    admin
      .from("documents")
      .insert({
        owner_id: user.id,
        subject_id: subjectId,
        kind: "paper",
        file_name: "Typed paper",
        source_text: "",
        sha256: "c".repeat(64),
        status: "review",
        draft: {
          examName: "Final",
          year: 2024,
          questions: [
            { number: "1", body: "Define a stack.", type: null, marks: 5 },
          ],
        },
      })
      .select()
      .single(),
  );
  await page.goto(`/student/documents/${document.id}`);
  await button(page, "Save this paper").click();
  await expect(text(page, "The paper is saved.")).toBeVisible();
  // Nobody has opened the topics page since, so the job must come from saving.
  await expect
    .poll(
      async () =>
        (
          await must(
            admin.from("question_topics").select().eq("owner_id", user.id),
          )
        ).length,
      { timeout: 30_000 },
    )
    .toBe(1);
  await inspect(page, "subject-with-topics");
  await page.getByRole("link", { name: "See my topics" }).click();
  await expectStars(page, "Stacks and queues", "5 out of 5 stars");

  await page.goto(`/student/documents/${document.id}`);
  await button(page, "Delete paper").click();
  await button(page, "Yes, delete").click();
  await expect(text(page, "No papers yet")).toBeVisible();
  await page.goto(path);
  await expect(text(page, "No past papers yet")).toBeVisible();
});

test("filters, and the must-study list on paper", async ({ page }) => {
  const problems = watchForProblems(page);
  await start(page);
  await expect(text(page, "Showing 4 of 4 topics")).toBeVisible();
  await expect(heading(page, "Topics by year")).toBeVisible({
    timeout: 30_000,
  });
  await expect(
    page.getByRole("row", { name: /Stacks and queues/ }).getByRole("cell"),
  ).toHaveText(["1", "1", "0"]);

  await button(page, "Not seen yet").click();
  await expect(text(page, "Showing 2 of 4 topics")).toBeVisible();
  await button(page, "Not seen yet").click();
  await select(page, "Chapter").selectOption({ label: "Algorithms" });
  await field(page, "Asked in").selectOption("2023");
  await field(page, "Type of question").selectOption("short");
  await expect(text(page, "Showing 1 of 4 topics")).toBeVisible();
  await field(page, "Search topics and questions").fill("stack");
  await expect(text(page, "No topics match")).toBeVisible();
  await button(page, "Clear all filters").click();
  await expect(text(page, "Showing 4 of 4 topics")).toBeVisible();

  await page.getByRole("link", { name: "Must-study list" }).click();
  await expect(heading(page, "Must-study list")).toBeVisible();
  await expect(
    page.getByRole("main").getByRole("listitem").filter({ visible: true }),
  ).toHaveText([/^Merge sort/, /^Stacks and queues/]);
  await expect(text(page, /Not counted yet: 2 questions/)).toBeVisible();
  await inspect(page, "must-study");
  await page.emulateMedia({ media: "print" });
  await expect(button(page, /Print/)).toHaveCount(0);
  await expect(
    page.getByRole("navigation").filter({ visible: true }),
  ).toHaveCount(0);
  await page.screenshot({
    path: `test-results/screenshots/must-study-paper-${test.info().project.name}.png`,
    fullPage: true,
  });
  expect(problems).toEqual([]);
});

test("empty subjects and a single paper", async ({ page }) => {
  await start(page, { exams: [], chapters: [] });
  await expect(text(page, "No syllabus to compare with")).toBeVisible();
  await inspect(page, "topics-empty");
  await page.context().clearCookies();
  await start(page, { exams: [] });
  await expect(text(page, "No past papers yet")).toBeVisible();
  await page.context().clearCookies();
  await start(page, {
    exams: [{ year: null, questions: [["Define a stack.", null]] }],
  });
  await expectStars(page, "Stacks and queues", "5 out of 5 stars");
  await expect(text(page, /^Low confidence/)).toBeVisible();
  await card(page, "Stacks and queues").locator("summary").click();
  await expect(text(page, "Final (year unknown)")).toBeVisible();
  await expect(text(page, /No marks are known/)).toBeVisible();
});

test("without AI: the notice, a failure, and topics chosen by hand", async ({
  page,
}) => {
  await start(page, {
    accepted: false,
    exams: [{ year: 2024, questions: [["[mock:malformed]", 5]] }],
  });
  await expect(button(page, "I understand")).toBeVisible();
  await inspect(page, "topics-notice");
  await button(page, "I understand").click();
  await expect(text(page, "AI gave no usable answer")).toBeVisible({
    timeout: 60_000,
  });
  await inspect(page, "topics-failed");
  // The question can be matched by hand, although AI never answered.
  await heading(page, "Questions without a topic (1)").click();
  await button(page, /^Choose topic/).click();
  await select(page, "Topic").selectOption({ label: "Graph traversal" });
  await button(page, "Save topic").click();
  await expectStars(page, "Graph traversal", "5 out of 5 stars");
  await expect(text(page, "AI gave no usable answer")).toHaveCount(0);
});

test("nobody can open another student's topics", async ({ page }) => {
  const other = await users.create();
  await must(
    admin.from("profiles").insert({
      id: other.id,
      role: "student",
      name: "Owner",
      adult_confirmed_at: new Date().toISOString(),
    }),
  );
  const subject = await must(
    admin
      .from("subjects")
      .insert({ owner_id: other.id, name: "Private subject" })
      .select()
      .single(),
  );
  await start(page, { exams: [] });
  for (const end of ["topics", "topics/must-study"]) {
    await page.goto(`/student/subjects/${subject.id}/${end}`);
    await expect(
      heading(page, "This page is not in the syllabus"),
    ).toBeVisible();
    await expect(page.getByText("Private")).toHaveCount(0);
  }
});
