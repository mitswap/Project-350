import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { seedClass } from "../../scripts/seed-class";
import {
  onboard,
  signIn,
  testUsers,
  visitorClient,
  type Client,
  type TestUser,
} from "../support/users";

type Table = keyof Database["public"]["Tables"];
type Row = Record<string, unknown>;

/** The column that says whose row it is, where it is not "owner_id". */
const OWNER_COLUMN: Partial<Record<Table, string>> = {
  profiles: "id",
  classrooms: "teacher_id",
  classroom_members: "student_id",
  exam_attempts: "student_id",
  attempt_answers: "student_id",
  ai_usage: "user_id",
  ai_cache: "user_id",
};
const ownerColumn = (table: Table) => OWNER_COLUMN[table] ?? "owner_id";

/** Postgres: permission denied, or refused by a row level security policy. */
const DENIED = "42501";

const users = testUsers();
let tables: Table[];
let teacher: TestUser;
let student: TestUser;
let clients: Record<
  "teacher" | "student" | "otherTeacher" | "otherStudent",
  Client
>;
let seeded: Awaited<ReturnType<typeof seedClass>>;

// The table name is only known at run time here, so rows are untyped.
const from = (client: Client, table: Table) => client.from(table as "subjects");

/** All tables at once: each check only waits for the network. */
const eachTable = (check: (table: Table) => Promise<void>) =>
  Promise.all(tables.map(check));

async function victimRows(table: Table): Promise<Row[]> {
  const { data, error } = await from(users.admin, table)
    .select()
    .in(ownerColumn(table), [teacher.id, student.id]);
  if (error) throw error;
  const rows: Row[] = data;
  return rows.sort((a, b) =>
    JSON.stringify(a).localeCompare(JSON.stringify(b)),
  );
}

beforeAll(async () => {
  // Every table the API knows, so a new table cannot be forgotten here.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? "";
  const response = await fetch(`${url}/rest/v1/`, { headers: { apikey: key } });
  const api = (await response.json()) as { definitions: object };
  tables = Object.keys(api.definitions) as Table[];

  const [otherTeacher, otherStudent] = [
    await users.create(),
    await users.create(),
  ];
  teacher = await users.create();
  student = await users.create();
  seeded = await seedClass(users.admin, teacher.id, student.id);
  clients = {
    teacher: await signIn(teacher),
    student: await signIn(student),
    otherTeacher: await signIn(otherTeacher),
    otherStudent: await signIn(otherStudent),
  };
  expect((await onboard(clients.otherTeacher, "teacher")).error).toBeNull();
  expect((await onboard(clients.otherStudent, "student")).error).toBeNull();
}, 120_000);

afterAll(() => users.cleanUp(), 60_000);

describe("strangers and other people's rows, in every table", () => {
  it("has seeded rows to protect in every table", async () => {
    expect(tables.length).toBeGreaterThan(25);
    const empty: string[] = [];
    await eachTable(async (table) => {
      if ((await victimRows(table)).length === 0) empty.push(table);
    });
    expect(empty).toEqual([]);
  });

  it("owners can read their own rows, so the checks below mean something", async () => {
    const hidden: string[] = [];
    await eachTable(async (table) => {
      if (table === "ai_cache") return;
      for (const [client, user] of [
        [clients.teacher, teacher],
        [clients.student, student],
      ] as const) {
        const { count: expected } = await from(users.admin, table)
          .select("*", { count: "exact", head: true })
          .eq(ownerColumn(table), user.id);
        const { count } = await from(client, table)
          .select("*", { count: "exact", head: true })
          .eq(ownerColumn(table), user.id);
        if (count !== expected)
          hidden.push(`${table}: ${count} of ${expected}`);
      }
    });
    expect(hidden).toEqual([]);
  });

  it.each(["otherTeacher", "otherStudent"] as const)(
    "%s cannot read, add, change or delete any of them",
    async (who) => {
      const client = clients[who];
      const { data: me } = await client.auth.getUser();
      const leaks: string[] = [];
      await eachTable(async (table) => {
        const column = ownerColumn(table);
        const before = await victimRows(table);

        const read = await from(client, table)
          .select()
          .in(column, [teacher.id, student.id]);
        if (read.data?.length) leaks.push(`${table}: read`);

        for (const patch of [
          { [column]: me.user?.id },
          { [column]: teacher.id },
        ]) {
          const changed = await from(client, table)
            .update(patch as never)
            .in(column, [teacher.id, student.id])
            .select();
          if (changed.data?.length) leaks.push(`${table}: update`);
        }

        const removed = await from(client, table)
          .delete()
          .in(column, [teacher.id, student.id])
          .select();
        if (removed.data?.length) leaks.push(`${table}: delete`);

        // Pretend to be the victim. "search" is a generated column.
        const copy = { ...before[0] };
        delete copy.search;
        const forged = "id" in copy ? { ...copy, id: randomUUID() } : copy;
        const added = await from(client, table).insert(forged as never);
        if (added.error?.code !== DENIED) {
          leaks.push(`${table}: insert gave ${added.error?.code ?? "success"}`);
        }

        // The result alone could hide a change, so look at the real rows.
        expect(await victimRows(table), table).toEqual(before);
      });
      expect(leaks).toEqual([]);
    },
    90_000,
  );

  it("a logged-out visitor is refused by every table", async () => {
    const visitor = visitorClient();
    const open: string[] = [];
    await eachTable(async (table) => {
      const { error } = await from(visitor, table).select();
      if (error?.code !== DENIED) open.push(table);
    });
    expect(open).toEqual([]);
  }, 30_000);

  it("a row cannot be attached to somebody else's parent", async () => {
    const { data: me } = await clients.otherStudent.auth.getUser();
    const { error } = await clients.otherStudent.from("papers").insert({
      owner_id: me.user?.id ?? "",
      subject_id: seeded.subjectId,
    });
    expect(error?.code).toBe("23503");
  });
});

describe("a class shares only what it should", () => {
  it("a member reads the published syllabus, not a draft", async () => {
    const topics = () => clients.student.from("topics").select();
    expect((await topics()).data).toHaveLength(5);

    const setStatus = (status: "draft" | "published") =>
      clients.teacher
        .from("syllabi")
        .update({ status })
        .eq("classroom_id", seeded.classroomId);
    expect((await setStatus("draft")).error).toBeNull();
    expect((await topics()).data).toEqual([]);
    expect((await setStatus("published")).error).toBeNull();
  });

  it("a member cannot change the class, its syllabus or its exam", async () => {
    const { student: member } = clients;
    for (const { data } of [
      await member
        .from("classrooms")
        .update({ name: "x" })
        .eq("id", seeded.classroomId)
        .select(),
      await member
        .from("syllabi")
        .update({ version: 9 })
        .eq("classroom_id", seeded.classroomId)
        .select(),
      await member
        .from("exams")
        .update({ title: "x" })
        .eq("id", seeded.examId)
        .select(),
      await member.from("exams").delete().eq("id", seeded.examId).select(),
    ]) {
      expect(data).toEqual([]);
    }
  });

  it("shows exam questions after starting and answers after submitting", async () => {
    const { data: exam } = await clients.teacher
      .from("exams")
      .insert({
        owner_id: teacher.id,
        classroom_id: seeded.classroomId,
        title: "Mock exam 2",
      })
      .select()
      .single();
    const examId = exam?.id ?? "";
    const { data: question } = await clients.teacher
      .from("exam_questions")
      .insert({
        owner_id: teacher.id,
        exam_id: examId,
        type: "short",
        difficulty: "easy",
        prompt: "What is a stack?",
        marks: 2,
      })
      .select()
      .single();
    const questionId = question?.id ?? "";
    const { error } = await clients.teacher.from("exam_answer_keys").insert({
      owner_id: teacher.id,
      question_id: questionId,
      answer: { text: "Last in, first out" },
    });
    expect(error).toBeNull();

    const visible = async () => {
      const { student: member } = clients;
      const exams = await member.from("exams").select().eq("id", examId);
      const questions = await member
        .from("exam_questions")
        .select()
        .eq("exam_id", examId);
      const keys = await member
        .from("exam_answer_keys")
        .select()
        .eq("question_id", questionId);
      return [exams, questions, keys].map(({ data }) => data?.length);
    };

    expect(await visible()).toEqual([0, 0, 0]);
    await clients.teacher
      .from("exams")
      .update({ status: "published" })
      .eq("id", examId);
    expect(await visible()).toEqual([1, 0, 0]);

    // Students have no way to start or submit an attempt by themselves.
    const forged = await clients.student
      .from("exam_attempts")
      .insert({ exam_id: examId, student_id: student.id });
    expect(forged.error?.code).toBe(DENIED);

    const attempt = { exam_id: examId, student_id: student.id };
    // Started in the past: this computer's clock may differ from the database's.
    const started_at = new Date(Date.now() - 3_600_000).toISOString();
    const start = await users.admin
      .from("exam_attempts")
      .insert({ ...attempt, started_at });
    expect(start.error).toBeNull();
    expect(await visible()).toEqual([1, 1, 0]);
    const cheat = await clients.student
      .from("exam_attempts")
      .update({ submitted_at: new Date().toISOString() })
      .match(attempt);
    expect(cheat.error?.code).toBe(DENIED);

    const submit = await users.admin
      .from("exam_attempts")
      .update({ submitted_at: new Date().toISOString() })
      .match(attempt);
    expect(submit.error).toBeNull();
    expect(await visible()).toEqual([1, 1, 1]);
  }, 30_000);

  it("shares finished documents, and nothing between classmates or after leaving", async () => {
    const classmate = clients.otherStudent;
    const { data: me } = await classmate.auth.getUser();
    const membership = {
      classroom_id: seeded.classroomId,
      student_id: me.user?.id ?? "",
    };
    const shared = async () => {
      const documents = await classmate.from("documents").select();
      const chunks = await classmate.from("document_chunks").select();
      const topics = await classmate.from("topics").select();
      const exams = await classmate
        .from("exams")
        .select()
        .eq("id", seeded.examId);
      return [documents, chunks, topics, exams].map(({ data }) => data?.length);
    };
    const setStatus = (status: "ready" | "failed") =>
      clients.teacher
        .from("documents")
        .update({ status })
        .eq("classroom_id", seeded.classroomId);

    expect(await shared()).toEqual([0, 0, 0, 0]);
    const joined = await users.admin
      .from("classroom_members")
      .insert(membership);
    expect(joined.error).toBeNull();
    expect(await shared()).toEqual([1, 1, 5, 1]);
    expect((await setStatus("failed")).error).toBeNull();
    expect(await shared()).toEqual([0, 0, 5, 1]);
    expect((await setStatus("ready")).error).toBeNull();

    // The seeded student has an attempt, answers, papers and a membership.
    for (const table of tables) {
      const { data } = await from(classmate, table)
        .select()
        .eq(ownerColumn(table), student.id);
      expect(data ?? [], table).toEqual([]);
    }
    expect((await classmate.from("exam_questions").select()).data).toEqual([]);
    expect((await classmate.from("exam_answer_keys").select()).data).toEqual(
      [],
    );

    const removed = await clients.teacher
      .from("classroom_members")
      .delete()
      .match(membership)
      .select();
    expect(removed.data).toHaveLength(1);
    expect(await shared()).toEqual([0, 0, 0, 0]);
  });
});
