import { scoreTopics, type Stars } from "@/lib/topic-score";

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Turns saved questions and matches into ratings. Pure: no AI, no database. */

export type Topic = {
  id: string;
  title: string;
  chapterId: string;
  chapter: string;
};
export type Paper = {
  id: string;
  documentId: string | null;
  examName: string | null;
  year: number | null;
};
export type Question = {
  id: string;
  paperId: string;
  number: string | null;
  body: string;
  type: string | null;
  marks: number | null;
  /** The syllabus it was last compared with. */
  syllabusId: string | null;
  /** The student said that no topic fits. */
  outside: boolean;
  /** Title of the topic the student last chose, in any version of the syllabus. */
  chosenTitle: string | null;
  match: {
    topicId: string;
    confidence: number;
    confirmed: boolean;
  } | null;
};
export type SubjectData = {
  syllabusId: string | null;
  /** In the order of the syllabus. */
  topics: Topic[];
  /** Oldest upload first. */
  papers: Paper[];
  /** In the order of the paper. */
  questions: Question[];
};

/** Below this, a match is a guess. It counts only after the student confirms it. */
export const SURE_FROM = 0.5;

export type Source = {
  id: string;
  number: string | null;
  body: string;
  type: string | null;
  marks: number | null;
  paperId: string;
  documentId: string | null;
  paper: string;
  year: number | null;
  topicId: string | null;
  confirmed: boolean;
};
export type RatedTopic = Topic & {
  score: number;
  stars: Stars;
  paperCount: number;
  totalMarks: number;
  sources: Source[];
};
export type Analysis = {
  /** Highest score first, then in the order of the syllabus. */
  topics: RatedTopic[];
  chapters: {
    id: string;
    title: string;
    marks: number;
    questions: number;
    /** Part of all marks, or of all questions if no marks are known. */
    share: number;
  }[];
  /** Papers that ratings are made from. */
  paperCount: number;
  /** Papers of which no question was compared yet. They would lower every rating. */
  waitingPapers: number;
  /** Oldest first. Papers without a year come last, as null. */
  years: { year: number | null; papers: number }[];
  highestMarks: number;
  usesMarks: boolean;
  /** Counted questions whose marks are unknown. */
  withoutMarks: number;
  lowConfidence: boolean;
  questionCount: number;
  /** Not compared with this syllabus yet. Not counted. */
  pending: Source[];
  /** Guesses, and questions for which AI found no topic. Not counted. */
  toCheck: Source[];
  /** The student said these are not in the syllabus. */
  outside: Source[];
  /** Names of papers that were left out because they repeat another one. */
  repeated: string[];
};

export const paperName = ({
  examName,
  year,
}: Pick<Paper, "examName" | "year">) =>
  [examName ?? "Paper", year ?? "(year unknown)"].join(" ");

/** Groups without losing the order. */
function groupBy<T>(items: readonly T[], keyOf: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

/**
 * The same file cannot be added to a subject twice, but two files of one exam can.
 * They count once if their year and all their questions are the same, ignoring case,
 * spaces and punctuation. A scan that was read differently still counts twice.
 */
export function withoutRepeats(data: SubjectData) {
  const questionsOf = groupBy(data.questions, ({ paperId }) => paperId);
  const seen = new Set<string>();
  const papers: Paper[] = [];
  const repeated: Paper[] = [];
  for (const paper of data.papers) {
    const bodies = (questionsOf.get(paper.id) ?? []).map(({ body }) =>
      body
        .toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
        .trim(),
    );
    const print = JSON.stringify([paper.year, bodies.sort()]);
    if (bodies.length > 0 && seen.has(print)) repeated.push(paper);
    else papers.push(paper);
    seen.add(print);
  }
  const kept = new Set(papers.map(({ id }) => id));
  return {
    papers,
    repeated,
    questions: data.questions.filter(({ paperId }) => kept.has(paperId)),
  };
}

/** What AI or the student still has to compare with the syllabus in use. */
export const pendingQuestions = (data: SubjectData) =>
  data.syllabusId === null
    ? []
    : withoutRepeats(data).questions.filter(
        ({ syllabusId }) => syllabusId !== data.syllabusId,
      );

export function analyse(data: SubjectData): Analysis {
  const { papers, repeated, questions } = withoutRepeats(data);
  const paperOf = new Map(papers.map((paper) => [paper.id, paper]));
  const topicIds = new Set(data.topics.map(({ id }) => id));

  const counted = new Map<string, Source[]>();
  const toCheck: Source[] = [];
  const outside: Source[] = [];
  const pending: Source[] = [];
  for (const question of questions) {
    const paper = paperOf.get(question.paperId)!;
    const match =
      question.match && topicIds.has(question.match.topicId)
        ? question.match
        : null;
    const source: Source = {
      id: question.id,
      number: question.number,
      body: question.body,
      type: question.type,
      marks: question.marks,
      paperId: paper.id,
      documentId: paper.documentId,
      paper: paperName(paper),
      year: paper.year,
      topicId: match?.topicId ?? null,
      confirmed: match?.confirmed ?? question.outside,
    };
    if (data.syllabusId === null || question.syllabusId !== data.syllabusId) {
      // A topic of an older syllabus says nothing here.
      pending.push({ ...source, topicId: null, confirmed: false });
    } else if (match && (match.confirmed || match.confidence >= SURE_FROM)) {
      const sources = counted.get(match.topicId);
      if (sources) sources.push(source);
      else counted.set(match.topicId, [source]);
    } else if (question.outside) outside.push(source);
    else toCheck.push(source);
  }

  const pendingIn = groupBy(pending, ({ paperId }) => paperId);
  const questionsIn = groupBy(questions, ({ paperId }) => paperId);
  const compared = papers.filter(
    ({ id }) =>
      !pendingIn.has(id) ||
      pendingIn.get(id)!.length < questionsIn.get(id)!.length,
  );

  const all = [...counted].flatMap(([topicId, sources]) =>
    sources.map(({ paperId, marks }) => ({ topicId, paperId, marks })),
  );
  const result = scoreTopics([...topicIds], compared, all);
  const scoreOf = new Map(result.topics.map((one) => [one.topicId, one]));
  const byYear = (a: Source, b: Source) => (b.year ?? 0) - (a.year ?? 0);
  const topics = data.topics.map((topic): RatedTopic => {
    const { score, stars, paperCount, totalMarks } = scoreOf.get(topic.id)!;
    return {
      ...topic,
      score,
      stars,
      paperCount,
      totalMarks,
      // Newest first. The sort is stable, so the order in a paper stays.
      sources: [...(counted.get(topic.id) ?? [])].sort(byYear),
    };
  });

  const totalMarks = topics.reduce((sum, topic) => sum + topic.totalMarks, 0);
  const chapters = [...groupBy(topics, ({ chapterId }) => chapterId)].map(
    ([id, own]) => {
      const marks = round2(
        own.reduce((sum, topic) => sum + topic.totalMarks, 0),
      );
      const count = own.reduce((sum, { sources }) => sum + sources.length, 0);
      const [part, whole] = result.usesMarks
        ? [marks, totalMarks]
        : [count, all.length];
      return {
        id,
        title: own[0]!.chapter,
        marks,
        questions: count,
        share: whole > 0 ? part / whole : 0,
      };
    },
  );

  const years = [...groupBy(compared, ({ year }) => String(year)).values()]
    .map((group) => ({ year: group[0]!.year, papers: group.length }))
    .sort((a, b) => (a.year ?? Infinity) - (b.year ?? Infinity));

  return {
    topics: topics.sort((a, b) => b.score - a.score),
    chapters,
    paperCount: result.paperCount,
    waitingPapers: papers.length - compared.length,
    years,
    highestMarks: Math.max(0, ...topics.map((topic) => topic.totalMarks)),
    usesMarks: result.usesMarks,
    withoutMarks: all.filter(({ marks }) => marks === null).length,
    lowConfidence: result.lowConfidence,
    questionCount: questions.length,
    pending,
    toCheck,
    outside,
    repeated: repeated.map(paperName),
  };
}

export type Filters = {
  /** Empty means all. */
  stars: Stars[];
  chapterId: string;
  /** "none" is a paper without a year. */
  year: string;
  type: string;
  search: string;
};
export const NO_FILTERS: Filters = {
  stars: [],
  chapterId: "",
  year: "",
  type: "",
  search: "",
};

/** Filters hide topics. They never change a rating. */
export function filterTopics(
  topics: readonly RatedTopic[],
  { stars, chapterId, year, type, search }: Filters,
) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return topics.filter((topic) => {
    if (stars.length > 0 && !stars.includes(topic.stars)) return false;
    if (chapterId && topic.chapterId !== chapterId) return false;
    // One question must fit both, or "MCQ in 2023" would also find other years.
    if (
      (year || type) &&
      !topic.sources.some(
        (source) =>
          (!year || String(source.year ?? "none") === year) &&
          (!type || source.type === type),
      )
    ) {
      return false;
    }
    const text = [
      topic.title,
      topic.chapter,
      ...topic.sources.map(({ body }) => body),
    ]
      .join(" ")
      .toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/** Three stars and more. If there are none, every topic that was asked. */
export function mustStudy(topics: readonly RatedTopic[]) {
  const top = topics.filter(({ stars }) => stars >= 3);
  return top.length > 0 ? top : topics.filter(({ stars }) => stars > 0);
}
