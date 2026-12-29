import type { SupabaseClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "node:crypto";
import type { Database } from "../src/lib/supabase/database.types.ts";

type Tables = Database["public"]["Tables"];
type Insert<T extends keyof Tables> = Tables[T]["Insert"];

const sha256 = (text: string) =>
  createHash("sha256").update(text).digest("hex");

const SYLLABUS = [
  {
    title: "Core structures",
    topics: ["Arrays and linked lists", "Stacks and queues", "Trees"],
  },
  { title: "Algorithms", topics: ["Sorting", "Graph traversal"] },
];

/** [question, type, marks, index of the topic in SYLLABUS order] */
type Question = [
  string,
  Database["public"]["Enums"]["question_type"],
  number,
  number,
];
const PAPERS: { year: number; questions: Question[] }[] = [
  {
    year: 2023,
    questions: [
      ["Trace quicksort on 7, 2, 9, 4.", "short", 5, 3],
      ["Compare arrays with linked lists.", "broad", 10, 0],
    ],
  },
  {
    year: 2024,
    questions: [
      ["Explain merge sort with an example.", "broad", 10, 3],
      ["BFS ও DFS এর মধ্যে পার্থক্য লেখ।", "short", 5, 4],
    ],
  },
];

/**
 * Fills every table with a small, connected data set: one class, its teacher
 * and one student. Used by `npm run seed` and by the tests, which use it to
 * prove that nobody outside the class can reach any of it.
 */
export async function seedClass(
  admin: SupabaseClient<Database>,
  teacherId: string,
  studentId: string,
) {
  async function insert<T extends keyof Tables>(
    table: T,
    rows: Insert<T>[],
  ): Promise<Tables[T]["Row"][]> {
    const { data, error } = await admin
      .from(table)
      // The client cannot link a generic table name to its row type.
      .insert(rows as never)
      .select();
    if (error) throw new Error(`Seeding ${table}: ${error.message}`);
    return data as unknown as Tables[T]["Row"][];
  }
  async function insertOne<T extends keyof Tables>(table: T, row: Insert<T>) {
    const [created] = await insert(table, [row]);
    if (!created) throw new Error(`Seeding ${table}: no row returned`);
    return created;
  }

  const adult_confirmed_at = new Date().toISOString();
  await insert("profiles", [
    {
      id: teacherId,
      role: "teacher",
      name: "Demo Teacher",
      timezone: "Asia/Dhaka",
      adult_confirmed_at,
    },
    {
      id: studentId,
      role: "student",
      name: "Demo Student",
      timezone: "Asia/Dhaka",
      adult_confirmed_at,
    },
  ]);

  // Teacher: a class with a published syllabus and one published exam.
  const classroom = await insertOne("classrooms", {
    teacher_id: teacherId,
    name: "Data Structures, section A",
    join_code: randomBytes(4).toString("hex").toUpperCase(),
  });
  await insert("classroom_members", [
    { classroom_id: classroom.id, student_id: studentId },
  ]);
  const taught = await insertOne("subjects", {
    owner_id: teacherId,
    name: "Data Structures",
  });
  const syllabus = await insertOne("syllabi", {
    owner_id: teacherId,
    subject_id: taught.id,
    classroom_id: classroom.id,
    status: "published",
    published_at: new Date().toISOString(),
  });
  const notes =
    "A queue is first in, first out. A stack is last in, first out.";
  const handout = await insertOne("documents", {
    owner_id: teacherId,
    subject_id: taught.id,
    classroom_id: classroom.id,
    kind: "material",
    status: "ready",
    file_name: "Lecture 2.txt",
    source_text: notes,
    sha256: sha256(notes),
  });
  await insert("document_chunks", [
    {
      owner_id: teacherId,
      document_id: handout.id,
      position: 0,
      page: 1,
      content: notes,
    },
  ]);
  const topicIds: string[] = [];
  for (const [position, { title, topics }] of SYLLABUS.entries()) {
    const chapter = await insertOne("chapters", {
      owner_id: teacherId,
      syllabus_id: syllabus.id,
      position,
      title,
    });
    const rows = await insert(
      "topics",
      topics.map((topic, index) => ({
        owner_id: teacherId,
        chapter_id: chapter.id,
        position: index,
        title: topic,
      })),
    );
    topicIds.push(...rows.map(({ id }) => id));
  }
  const topicId = (index: number) => {
    const id = topicIds[index];
    if (!id) throw new Error(`No seeded topic ${index}`);
    return id;
  };

  const mcq = {
    type: "mcq",
    difficulty: "easy",
    prompt: "Which structure is first in, first out?",
    options: ["Stack", "Queue", "Tree", "Heap"],
  } as const;
  await insert("question_bank", [
    {
      ...mcq,
      options: [...mcq.options],
      owner_id: teacherId,
      topic_id: topicId(1),
      status: "reviewed",
      answer: { option: 1 },
    },
  ]);
  const exam = await insertOne("exams", {
    owner_id: teacherId,
    classroom_id: classroom.id,
    title: "Mock exam 1",
    duration_minutes: 30,
    status: "published",
    published_at: new Date().toISOString(),
  });
  const question = await insertOne("exam_questions", {
    ...mcq,
    options: [...mcq.options],
    owner_id: teacherId,
    exam_id: exam.id,
    topic_id: topicId(1),
    marks: 2,
  });
  await insert("exam_answer_keys", [
    { question_id: question.id, owner_id: teacherId, answer: { option: 1 } },
  ]);

  // Student: two past papers matched to the class syllabus.
  const studied = await insertOne("subjects", {
    owner_id: studentId,
    name: "Data Structures",
  });
  for (const { year, questions } of PAPERS) {
    const text = questions.map(([body]) => body).join("\n");
    const document = await insertOne("documents", {
      owner_id: studentId,
      subject_id: studied.id,
      kind: "paper",
      status: "ready",
      file_name: `Final ${year}.txt`,
      source_text: text,
      sha256: sha256(text),
    });
    await insert("document_chunks", [
      {
        owner_id: studentId,
        document_id: document.id,
        position: 0,
        page: 1,
        content: text,
      },
    ]);
    const paper = await insertOne("papers", {
      owner_id: studentId,
      subject_id: studied.id,
      document_id: document.id,
      exam_name: "Final",
      year,
    });
    const rows = await insert(
      "extracted_questions",
      questions.map(([body, type, marks], position) => ({
        owner_id: studentId,
        paper_id: paper.id,
        position,
        number: String(position + 1),
        body,
        type,
        marks,
      })),
    );
    await insert(
      "question_topics",
      rows.map((row) => ({
        owner_id: studentId,
        question_id: row.id,
        topic_id: topicId(questions[row.position]?.[3] ?? 0),
        confidence: 0.95,
        confirmed: true,
      })),
    );
  }
  // Part 5.2 for "Sorting": F = 2/2, M = 15/15, R = 3/3.
  await insert("topic_stats", [
    {
      owner_id: studentId,
      topic_id: topicId(3),
      papers_with_topic: 2,
      total_papers: 2,
      total_marks: 15,
      score: 1,
      stars: 5,
    },
  ]);

  const thread = await insertOne("chat_threads", {
    owner_id: studentId,
    subject_id: studied.id,
    title: "Sorting questions",
  });
  await insert("chat_messages", [
    {
      owner_id: studentId,
      thread_id: thread.id,
      role: "user",
      content: "Which sorting algorithm is asked most?",
    },
  ]);

  const today = new Date().toISOString().slice(0, 10);
  const routine = await insertOne("routines", {
    owner_id: studentId,
    title: "Final exam plan",
    minutes_per_day: 60,
  });
  const task = await insertOne("routine_tasks", {
    owner_id: studentId,
    routine_id: routine.id,
    topic_id: topicId(3),
    title: "Practise sorting",
    repeat: "daily",
    starts_on: today,
    minutes: 30,
  });
  await insert("task_completions", [
    { owner_id: studentId, task_id: task.id, done_on: today },
  ]);

  const card = await insertOne("flashcards", {
    owner_id: studentId,
    topic_id: topicId(3),
    front: "Worst case of quicksort?",
    back: "O(n²), for example when the pivot is always the smallest item.",
  });
  await insert("flashcard_reviews", [
    {
      owner_id: studentId,
      flashcard_id: card.id,
      rating: 3,
      interval_days: 1,
      due_on: today,
    },
  ]);

  const started = Date.now() - 20 * 60_000;
  const attempt = await insertOne("exam_attempts", {
    exam_id: exam.id,
    student_id: studentId,
    started_at: new Date(started).toISOString(),
    deadline_at: new Date(started + 30 * 60_000).toISOString(),
    submitted_at: new Date(started + 10 * 60_000).toISOString(),
    score: 2,
  });
  await insert("attempt_answers", [
    {
      attempt_id: attempt.id,
      question_id: question.id,
      exam_id: exam.id,
      student_id: studentId,
      response: { option: 1 },
      awarded_marks: 2,
    },
  ]);

  await insert("ai_usage", [
    { user_id: studentId, feature: "seed", model: "mock", status: "success" },
  ]);
  await insert("ai_cache", [
    {
      user_id: studentId,
      key: sha256("seed"),
      response: { example: true },
      expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    },
  ]);

  return { classroomId: classroom.id, subjectId: studied.id, examId: exam.id };
}
