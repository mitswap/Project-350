/**
 * The star rating from Part 5.2 of MASTER_PROMPT.md. Pure arithmetic: no AI, no
 * database. Ratings describe past papers and do not predict an exam.
 */

export type ScoredPaper = {
  id: string;
  /** Null when the paper's year is unknown. */
  year: number | null;
};

export type TopicQuestion = {
  topicId: string;
  paperId: string;
  /** Null when the paper does not state the marks. */
  marks: number | null;
};

export type Stars = 0 | 1 | 2 | 3 | 4 | 5;

export type TopicScore = {
  topicId: string;
  score: number;
  stars: Stars;
  /** Papers containing the topic. Several questions in one paper count once. */
  paperCount: number;
  totalMarks: number;
};

export type ScoreResult = {
  topics: TopicScore[];
  paperCount: number;
  /** False when no question has marks, which changes the formula. */
  usesMarks: boolean;
  /** True with fewer than three papers. */
  lowConfidence: boolean;
};

export const LOW_CONFIDENCE_BELOW = 3;

export function starsForScore(score: number): Stars {
  if (score >= 0.75) return 5;
  if (score >= 0.55) return 4;
  if (score >= 0.35) return 3;
  if (score >= 0.15) return 2;
  if (score > 0) return 1;
  return 0;
}

const round4 = (value: number) => Math.round(value * 10_000) / 10_000;

/**
 * A paper with an unknown year gets weight 1, the same as the oldest paper, so
 * a missing year never makes a topic look recent. Repeated ids count once;
 * detecting the same file uploaded twice is the caller's job.
 */
function paperWeights(papers: readonly ScoredPaper[]): Map<string, number> {
  const years = papers.flatMap(({ year }) => (year === null ? [] : [year]));
  const oldest = Math.min(...years);
  return new Map(
    papers.map(({ id, year }) => [id, year === null ? 1 : year - oldest + 1]),
  );
}

export function scoreTopics(
  topicIds: readonly string[],
  papers: readonly ScoredPaper[],
  questions: readonly TopicQuestion[],
): ScoreResult {
  const weights = paperWeights(papers);
  const totalWeight = [...weights.values()].reduce((sum, w) => sum + w, 0);

  const found = new Map(
    [...new Set(topicIds)].map((id) => [
      id,
      { papers: new Set<string>(), marks: 0 },
    ]),
  );
  for (const { topicId, paperId, marks } of questions) {
    const topic = found.get(topicId);
    if (!topic || !weights.has(paperId)) continue;
    topic.papers.add(paperId);
    topic.marks += marks ?? 0;
  }

  const highestMarks = Math.max(0, ...[...found.values()].map((t) => t.marks));
  const usesMarks = highestMarks > 0;

  const topics = [...found].map(([topicId, topic]): TopicScore => {
    const paperCount = topic.papers.size;
    let score = 0;
    if (paperCount > 0) {
      const frequency = paperCount / weights.size;
      const recency =
        [...topic.papers].reduce((sum, id) => sum + weights.get(id)!, 0) /
        totalWeight;
      score = round4(
        usesMarks
          ? 0.6 * frequency +
              0.25 * (topic.marks / highestMarks) +
              0.15 * recency
          : 0.75 * frequency + 0.25 * recency,
      );
    }
    return {
      topicId,
      score,
      stars: starsForScore(score),
      paperCount,
      // 1.1 + 2.2 is not quite 3.3 for a computer.
      totalMarks: Math.round(topic.marks * 100) / 100,
    };
  });

  return {
    topics,
    paperCount: weights.size,
    usesMarks,
    lowConfidence: weights.size < LOW_CONFIDENCE_BELOW,
  };
}
