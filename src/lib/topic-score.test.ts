import { describe, expect, it } from "vitest";
import {
  scoreTopics,
  starsForScore,
  type ScoredPaper,
  type TopicQuestion,
} from "./topic-score";

const YEARS = [2020, 2021, 2022, 2023, 2024];
const PAPERS: ScoredPaper[] = YEARS.map((year) => ({ id: `p${year}`, year }));

/** The required fixture from Part 5.2: topic, years, total marks, then results. */
const FIXTURE = [
  ["A", YEARS, 50, 1, 5, 1, 5],
  ["B", [2021, 2022, 2023, 2024], 30, 0.77, 5, 0.8333, 5],
  ["C", [2022, 2023, 2024], 30, 0.63, 4, 0.65, 4],
  ["D", [2020, 2021, 2022], 20, 0.52, 3, 0.55, 4],
  ["E", [2024], 10, 0.22, 2, 0.2333, 2],
  ["F", [2020], 2, 0.14, 1, 0.1667, 2],
  ["G", [], 0, 0, 0, 0, 0],
] as const;
const TOPICS = FIXTURE.map(([topic]) => topic);

function questions(withMarks: boolean): TopicQuestion[] {
  return FIXTURE.flatMap(([topicId, years, total]) =>
    years.map((year, index) => ({
      topicId,
      paperId: `p${year}`,
      // The whole total sits on one question: only the sum may matter.
      marks: withMarks ? (index === 0 ? total : 0) : null,
    })),
  );
}

const only = (result: ReturnType<typeof scoreTopics>) => result.topics[0]!;

describe("scoreTopics: the required fixture", () => {
  const marked = scoreTopics(TOPICS, PAPERS, questions(true));
  const unmarked = scoreTopics(TOPICS, PAPERS, questions(false));

  it.each(FIXTURE)("topic %s", (id, _years, _marks, score, stars, s2, st2) => {
    const find = (r: typeof marked) => r.topics.find((t) => t.topicId === id);
    expect(find(marked)).toMatchObject({ score, stars });
    expect(find(unmarked)).toMatchObject({ score: s2, stars: st2 });
  });

  it("reports which formula was used", () => {
    expect(marked.usesMarks).toBe(true);
    expect(unmarked.usesMarks).toBe(false);
    expect(marked.lowConfidence).toBe(false);
  });
});

describe("scoreTopics: edge cases", () => {
  const ask = (topicId: string, paperId: string, marks: number | null = null) =>
    ({ topicId, paperId, marks }) satisfies TopicQuestion;

  it("handles zero papers", () => {
    const result = scoreTopics(["A"], [], []);
    expect(only(result)).toMatchObject({ score: 0, stars: 0 });
    expect(result).toMatchObject({ paperCount: 0, lowConfidence: true });
  });

  it("handles one paper", () => {
    const result = scoreTopics(["A"], [PAPERS[0]!], [ask("A", "p2020", 5)]);
    expect(only(result)).toMatchObject({ score: 1, stars: 5 });
    expect(result.lowConfidence).toBe(true);
  });

  it("is confident from three papers", () => {
    expect(scoreTopics([], PAPERS.slice(0, 2), []).lowConfidence).toBe(true);
    expect(scoreTopics([], PAPERS.slice(0, 3), []).lowConfidence).toBe(false);
  });

  it("counts several questions in one paper once", () => {
    const result = scoreTopics(["A"], PAPERS, [
      ask("A", "p2024"),
      ask("A", "p2024"),
    ]);
    expect(only(result)).toMatchObject({ paperCount: 1, score: 0.2333 });
  });

  it("gives a paper without a year the lowest weight", () => {
    const papers = [
      { id: "new", year: 2024 },
      { id: "old", year: 2022 },
      { id: "unknown", year: null },
    ];
    // Weights 3, 1, 1: 0.75/3 + 0.25/5.
    expect(only(scoreTopics(["A"], papers, [ask("A", "unknown")])).score).toBe(
      0.3,
    );
  });

  it("works when no paper has a year", () => {
    const papers = [
      { id: "a", year: null },
      { id: "b", year: null },
    ];
    expect(only(scoreTopics(["A"], papers, [ask("A", "a")])).score).toBe(0.5);
  });

  it("treats two papers from the same year as two papers", () => {
    const papers = [
      { id: "a", year: 2024 },
      { id: "b", year: 2024 },
    ];
    expect(only(scoreTopics(["A"], papers, [ask("A", "a")])).score).toBe(0.5);
  });

  it("counts a repeated paper id once", () => {
    const result = scoreTopics(
      ["A"],
      [PAPERS[0]!, PAPERS[0]!],
      [ask("A", "p2020")],
    );
    expect(result.paperCount).toBe(1);
    expect(only(result).score).toBe(1);
  });

  it("ignores questions from unknown papers or topics", () => {
    const result = scoreTopics(["A"], PAPERS, [
      ask("A", "deleted", 99),
      ask("Z", "p2020", 99),
    ]);
    expect(result.topics).toHaveLength(1);
    expect(only(result)).toMatchObject({ score: 0, stars: 0, totalMarks: 0 });
  });
});

describe("starsForScore", () => {
  it.each([
    [1, 5],
    [0.75, 5],
    [0.7499, 4],
    [0.55, 4],
    [0.5499, 3],
    [0.35, 3],
    [0.3499, 2],
    [0.15, 2],
    [0.1499, 1],
    [0.0001, 1],
    [0, 0],
  ])("%f gives %i stars", (score, stars) => {
    expect(starsForScore(score)).toBe(stars);
  });
});
