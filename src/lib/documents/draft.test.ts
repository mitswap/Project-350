import { describe, expect, it } from "vitest";
import {
  draftProblems,
  loosePaperSchema,
  paperFromAi,
  paperSchema,
  syllabusFromAi,
  syllabusSchema,
} from "./draft";

const question = {
  number: "1(a)",
  text: "Define a stack.",
  type: "short",
  marks: 2,
} as const;
const answer = { examName: "Final", year: 2023, questions: [question] };

describe("paperFromAi", () => {
  it("keeps a year only if the paper really says it", () => {
    expect(paperFromAi(answer, "Final 2023").year).toBe(2023);
    expect(paperFromAi({ ...answer, year: 2024 }, "পরীক্ষা ২০২৪").year).toBe(
      2024,
    );
    expect(paperFromAi(answer, "Final exam").year).toBeNull();
    expect(paperFromAi(answer, "Code 120234").year).toBeNull();
    expect(paperFromAi({ ...answer, year: 3 }, "Section 3").year).toBeNull();
  });

  it("turns impossible values into unknown ones, and keeps unknown unknown", () => {
    const { questions } = paperFromAi(
      {
        ...answer,
        questions: [
          { ...question, marks: -5 },
          { number: " ", text: " Two \0", type: null, marks: null },
          { ...question, text: "   " },
        ],
      },
      "",
    );
    expect(questions).toEqual([
      { number: "1(a)", body: "Define a stack.", type: "short", marks: null },
      { number: null, body: "Two", type: null, marks: null },
    ]);
  });

  it("always gives a draft that can be saved, however long the answer", () => {
    const long = "ক".repeat(20_000);
    const draft = paperFromAi(
      {
        examName: long,
        year: null,
        questions: Array(600).fill({ ...question, number: long, text: long }),
      },
      "",
    );
    expect(paperSchema.safeParse(draft).success).toBe(true);
  });
});

it("an unfinished number does not stop the draft from being saved", () => {
  const draft = {
    examName: null,
    year: NaN,
    questions: [{ number: null, body: "x", type: null, marks: NaN }],
  };
  expect(loosePaperSchema.parse(draft)).toMatchObject({
    year: null,
    questions: [{ marks: null }],
  });
});

it("syllabusFromAi prefers the student's name and drops empty parts", () => {
  const chapters = [
    { title: "Sorting", topics: ["Merge sort", " "] },
    { title: "", topics: [] },
  ];
  const sorting = { title: "Sorting", topics: ["Merge sort"] };
  expect(syllabusFromAi({ subject: "CSE", chapters }, "My DS")).toEqual({
    subjectName: "My DS",
    chapters: [sorting],
  });
  expect(syllabusFromAi({ subject: null, chapters }, null).subjectName).toBe(
    "",
  );
});

describe("problems", () => {
  const problemsOf = (
    schema: typeof paperSchema | typeof syllabusSchema,
    draft: unknown,
  ) => {
    const { error } = schema.safeParse(draft);
    return error ? draftProblems(error) : {};
  };

  it("points at the field of a paper", () => {
    const body = "x";
    expect(
      problemsOf(paperSchema, {
        examName: null,
        year: NaN,
        questions: [
          { number: null, body, type: null, marks: null },
          { number: null, body: " ", type: null, marks: NaN },
        ],
      }),
    ).toEqual({
      year: "Use a year such as 2024.",
      "questions.1.body": "Write the question, or delete it.",
      "questions.1.marks": "Marks must be a number.",
    });
  });

  it("points at the chapter whose topics are wrong", () => {
    expect(
      problemsOf(syllabusSchema, {
        subjectName: "",
        chapters: [
          { title: "A", topics: [] },
          { title: "", topics: ["ok", "x".repeat(201)] },
        ],
      }),
    ).toEqual({
      subjectName: "Name the subject.",
      "chapters.0.topics": "Add at least one topic.",
      "chapters.1.title": "Name the chapter.",
      "chapters.1.topics": "Use 200 characters or fewer.",
    });
  });
});
