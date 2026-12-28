import { scoreTopics, type ScoredPaper } from "@/lib/topic-score";

/** Invented for the demo, and labelled as sample data wherever it is shown. */
export const SAMPLE_SUBJECT = "Data Structures";

export const SAMPLE_PAPERS = [2020, 2021, 2022, 2023, 2024].map((year) => ({
  id: String(year),
  year,
})) satisfies ScoredPaper[];

type SampleQuestion = { year: number; marks: number; text: string };
export type SampleTopic = {
  id: string;
  name: string;
  questions: SampleQuestion[];
};

export const SAMPLE_TOPICS: SampleTopic[] = [
  {
    id: "trees",
    name: "Trees and binary search trees",
    questions: [
      { year: 2020, marks: 10, text: "Insert eight keys into an empty BST." },
      { year: 2021, marks: 10, text: "Compare the three tree traversals." },
      { year: 2022, marks: 8, text: "Delete a node that has two children." },
      { year: 2023, marks: 10, text: "Show the rotations of an AVL insert." },
      { year: 2024, marks: 12, text: "Rebuild a tree from two traversals." },
    ],
  },
  {
    id: "sorting",
    name: "Sorting algorithms",
    questions: [
      { year: 2021, marks: 8, text: "Trace quicksort on the given array." },
      { year: 2022, marks: 8, text: "Explain why merge sort is stable." },
      { year: 2023, marks: 7, text: "Give the worst case of insertion sort." },
      { year: 2024, marks: 7, text: "Choose a sort for nearly sorted data." },
    ],
  },
  {
    id: "graphs",
    name: "Graph traversal",
    questions: [
      { year: 2022, marks: 10, text: "Run BFS from vertex A." },
      { year: 2023, marks: 10, text: "Use DFS to detect a cycle." },
      { year: 2024, marks: 10, text: "Compare BFS and DFS memory use." },
    ],
  },
  {
    id: "lists",
    name: "Linked lists",
    questions: [
      { year: 2020, marks: 7, text: "Reverse a singly linked list." },
      { year: 2021, marks: 7, text: "Find the middle node in one pass." },
      { year: 2022, marks: 6, text: "Compare arrays with linked lists." },
    ],
  },
  {
    id: "hashing",
    name: "Hashing",
    questions: [
      { year: 2024, marks: 10, text: "Resolve collisions by chaining." },
    ],
  },
  {
    id: "complexity",
    name: "Time complexity",
    questions: [{ year: 2020, marks: 2, text: "Define Big O notation." }],
  },
  { id: "heaps", name: "Heaps and priority queues", questions: [] },
];

/** Rates the sample topics with the app's real scoring function. */
export function rateSample(years: readonly string[]) {
  return scoreTopics(
    SAMPLE_TOPICS.map(({ id }) => id),
    SAMPLE_PAPERS.filter(({ id }) => years.includes(id)),
    SAMPLE_TOPICS.flatMap(({ id, questions }) =>
      questions.map(({ year, marks }) => ({
        topicId: id,
        paperId: String(year),
        marks,
      })),
    ),
  );
}
