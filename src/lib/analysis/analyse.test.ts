import { describe, expect, it } from "vitest";
import {
  analyse,
  filterTopics,
  mustStudy,
  NO_FILTERS,
  pendingQuestions,
  type Question,
  type SubjectData,
} from "./analyse";

const YEARS = [2020, 2021, 2022, 2023, 2024];
const S = "syllabus";

/** Part 5.2: topic, years, total marks, score, stars, then the last two without marks. */
const FIXTURE = [
  ["A", YEARS, 50, 1, 5, 1, 5],
  ["B", [2021, 2022, 2023, 2024], 30, 0.77, 5, 0.8333, 5],
  ["C", [2022, 2023, 2024], 30, 0.63, 4, 0.65, 4],
  ["D", [2020, 2021, 2022], 20, 0.52, 3, 0.55, 4],
  ["E", [2024], 10, 0.22, 2, 0.2333, 2],
  ["F", [2020], 2, 0.14, 1, 0.1667, 2],
  ["G", [], 0, 0, 0, 0, 0],
] as const;

const question = (
  paperId: string,
  topicId: string | null,
  more: Partial<Question> = {},
): Question => ({
  id: `${paperId}-${topicId}`,
  paperId,
  number: null,
  body: `About ${topicId} in ${paperId}`,
  type: "short",
  marks: null,
  syllabusId: S,
  outside: false,
  chosenTitle: null,
  match: topicId ? { topicId, confidence: 0.95, confirmed: false } : null,
  ...more,
});
const paper = (id: string, year: number | null = null) => ({
  id,
  year,
  documentId: null,
  examName: "Final",
});

const fixture = (withMarks: boolean): SubjectData => ({
  syllabusId: S,
  topics: FIXTURE.map(([id], i) => ({
    id,
    title: `Topic ${id}`,
    chapterId: i < 3 ? "c1" : "c2",
    chapter: i < 3 ? "First" : "Second",
  })),
  papers: YEARS.map((year) => paper(`p${year}`, year)),
  questions: FIXTURE.flatMap(([id, years, marks]) =>
    years.map((year, i) =>
      question(`p${year}`, id, {
        marks: withMarks ? (i === 0 ? marks : 0) : null,
      }),
    ),
  ),
});
const topicOf = (data: SubjectData, id: string) =>
  analyse(data).topics.find((topic) => topic.id === id)!;
const withQuestions = (...questions: Question[]): SubjectData => ({
  ...fixture(false),
  questions,
});

describe("the required fixture, from saved rows to stars", () => {
  it.each(FIXTURE)("topic %s", (id, years, marks, score, stars, s2, st2) => {
    const marked = topicOf(fixture(true), id);
    expect(marked).toMatchObject({ score, stars, totalMarks: marks });
    expect(topicOf(fixture(false), id)).toMatchObject({
      score: s2,
      stars: st2,
    });
    // Every rating can be traced to its questions, newest first.
    expect(marked.sources.map(({ year }) => year)).toEqual(
      [...years].reverse(),
    );
  });

  it("sorts topics by score and weighs chapters by marks", () => {
    const result = analyse(fixture(true));
    expect(result.topics.map(({ id }) => id).join("")).toBe("ABCDEFG");
    expect(result.chapters).toMatchObject([
      { title: "First", marks: 110, questions: 12, share: 110 / 142 },
      { title: "Second", marks: 32, questions: 5, share: 32 / 142 },
    ]);
    expect(result).toMatchObject({ highestMarks: 50, lowConfidence: false });
    expect(analyse(fixture(false)).chapters[0]?.share).toBe(12 / 17);
  });
});

describe("which questions count", () => {
  const guess = { topicId: "A", confidence: 0.3, confirmed: false };

  it("a guess counts only after it is confirmed", () => {
    const data = withQuestions(question("p2024", "A", { match: guess }));
    expect(topicOf(data, "A").stars).toBe(0);
    expect(analyse(data).toCheck).toMatchObject([{ topicId: "A" }]);
    data.questions[0]!.match = { ...guess, confirmed: true };
    expect(topicOf(data, "A").stars).toBeGreaterThan(0);
    expect(analyse(data).toCheck).toEqual([]);
  });

  it("moving a question changes both topics", () => {
    const before = fixture(true);
    const after = {
      ...before,
      questions: before.questions.map((one) =>
        one.id === "p2024-E"
          ? question("p2024", "G", { marks: 10, body: one.body })
          : one,
      ),
    };
    expect(topicOf(after, "E").stars).toBe(0);
    expect(topicOf(after, "G")).toMatchObject({ score: 0.22, stars: 2 });
  });

  it("a paper that waits for matching does not lower any rating", () => {
    const data = fixture(false);
    const before = topicOf(data, "B").score;
    data.papers.push(paper("new", 2025));
    data.questions.push(
      question("new", "B", { id: "n1", syllabusId: null }),
      question("new", "B", { id: "n2", syllabusId: null }),
    );
    expect(topicOf(data, "B").score).toBe(before);
    expect(analyse(data)).toMatchObject({ paperCount: 5, waitingPapers: 1 });
    data.questions.at(-1)!.syllabusId = S;
    expect(analyse(data)).toMatchObject({ paperCount: 6, waitingPapers: 0 });
  });

  it("adds decimal marks without computer dust", () => {
    const data = withQuestions(
      question("p2023", "A", { marks: 1.1 }),
      question("p2024", "A", { marks: 2.2 }),
    );
    expect(topicOf(data, "A").totalMarks).toBe(3.3);
    expect(analyse(data).chapters[0]?.marks).toBe(3.3);
  });

  it("keeps waiting, unmatched and outside questions apart", () => {
    const result = analyse(
      withQuestions(
        question("p2020", "A", { syllabusId: "old" }),
        question("p2021", null),
        question("p2022", null, { outside: true }),
      ),
    );
    expect(result.pending.map(({ paperId }) => paperId)).toEqual(["p2020"]);
    expect(result.toCheck.map(({ paperId }) => paperId)).toEqual(["p2021"]);
    expect(result.outside.map(({ paperId }) => paperId)).toEqual(["p2022"]);
    expect(result.topics.every(({ stars }) => stars === 0)).toBe(true);
  });
});

describe("edge cases", () => {
  it("handles nothing at all", () => {
    const empty = { syllabusId: null, topics: [], papers: [], questions: [] };
    expect(analyse(empty)).toMatchObject({
      topics: [],
      chapters: [],
      years: [],
      highestMarks: 0,
      lowConfidence: true,
    });
    expect(pendingQuestions(empty)).toEqual([]);
  });

  it("handles a syllabus without papers, and one paper", () => {
    const data: SubjectData = {
      ...fixture(true),
      papers: [],
      questions: [],
    };
    expect(analyse(data).topics.every(({ stars }) => stars === 0)).toBe(true);
    data.papers = [paper("only", 2024)];
    const one = analyse({ ...data, questions: [question("only", "A")] });
    expect(one.topics[0]).toMatchObject({ id: "A", stars: 5 });
    expect(one.lowConfidence).toBe(true);
  });

  it("counts two uploads of one exam once", () => {
    const data = {
      ...fixture(false),
      papers: [paper("pdf", 2024), paper("photo", 2024), paper("other", 2023)],
      questions: [
        question("pdf", "A", { body: "1. Define a stack!" }),
        question("photo", "A", { body: "define a  Stack", syllabusId: null }),
        question("other", "A", { body: "Define a stack" }),
      ],
    };
    const result = analyse(data);
    // "1. Define" and "define" differ. The photo is not compared yet.
    expect(result).toMatchObject({
      paperCount: 2,
      waitingPapers: 1,
      repeated: [],
    });
    data.questions[0]!.body = "Define a stack!";
    expect(analyse(data)).toMatchObject({
      paperCount: 2,
      repeated: ["Final 2024"],
      pending: [],
    });
    expect(pendingQuestions(data)).toEqual([]);
  });

  it("puts papers without a year last", () => {
    const data = {
      ...fixture(false),
      questions: [],
      papers: [
        paper("x"),
        paper("b", 2024),
        paper("a", 2023),
        paper("c", 2024),
      ],
    };
    expect(analyse(data).years).toEqual([
      { year: 2023, papers: 1 },
      { year: 2024, papers: 2 },
      { year: null, papers: 1 },
    ]);
  });
});

describe("filters", () => {
  const data = fixture(true);
  data.questions.push(
    question("p2020", "E", { id: "mcq", type: "mcq", body: "বাইনারি ট্রি" }),
  );
  const { topics } = analyse(data);
  const ids = (filters: object) =>
    filterTopics(topics, { ...NO_FILTERS, ...filters })
      .map(({ id }) => id)
      .sort()
      .join("");

  it.each([
    [{}, "ABCDEFG"],
    [{ stars: [5] }, "AB"],
    [{ stars: [0, 1] }, "FG"],
    [{ chapterId: "c1" }, "ABC"],
    [{ year: "2020" }, "ADEF"],
    [{ type: "mcq" }, "E"],
    // E has a short question in 2024 and an mcq in 2020.
    [{ type: "mcq", year: "2024" }, ""],
    [{ search: "TOPIC second" }, "DEFG"],
    [{ search: "ট্রি" }, "E"],
    [{ search: "nothing like this" }, ""],
  ])("%o", (filters, expected) => {
    expect(ids(filters)).toBe(expected);
  });

  it("the must-study list has three stars and more, or else what was asked", () => {
    expect(mustStudy(topics).every(({ stars }) => stars >= 3)).toBe(true);
    const weak = topics.filter(({ stars }) => stars < 3);
    expect(mustStudy(weak).map(({ stars }) => stars)).not.toContain(0);
    expect(mustStudy([])).toEqual([]);
  });
});
