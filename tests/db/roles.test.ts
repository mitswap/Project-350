import { afterAll, beforeAll, expect, it } from "vitest";
import {
  onboard,
  signIn,
  testUsers,
  visitorClient,
  type Client,
} from "../support/users";

const DENIED = "42501";
const users = testUsers();
let studentId: string;
let student: Client;

beforeAll(async () => {
  const user = await users.create();
  studentId = user.id;
  student = await signIn(user);
}, 60_000);
afterAll(() => users.cleanUp(), 60_000);

const profile = async () =>
  (await users.admin.from("profiles").select().eq("id", studentId)).data?.[0];

it("refuses onboarding for a visitor, a minor or an unknown timezone", async () => {
  const valid = {
    p_role: "student",
    p_name: "Test Person",
    p_language: "en",
    p_timezone: "Asia/Dhaka",
    p_is_adult: true,
  } as const;
  const visitor = await visitorClient().rpc("complete_onboarding", valid);
  expect(visitor.error?.code).toBe(DENIED);
  for (const change of [
    { p_is_adult: false },
    { p_timezone: "Mars/Base" },
    { p_name: "  " },
  ]) {
    const { error } = await student.rpc("complete_onboarding", {
      ...valid,
      ...change,
    });
    expect(error?.code, JSON.stringify(change)).toBe("23514");
  }
  expect(await profile()).toBeUndefined();
});

it("a user without a profile can own nothing", async () => {
  const { error } = await student
    .from("subjects")
    .insert({ owner_id: studentId, name: "Too early" });
  expect(error?.code).toBe("23503");
});

it("sets the role once and never lets the user change it", async () => {
  expect((await onboard(student, "student")).error).toBeNull();
  expect((await onboard(student, "teacher")).error?.code).toBe("23505");

  const direct = await student
    .from("profiles")
    .update({ role: "teacher" })
    .eq("id", studentId);
  expect(direct.error?.code).toBe(DENIED);
  const upsert = await student.from("profiles").upsert({
    id: studentId,
    role: "teacher",
    name: "x",
    adult_confirmed_at: new Date().toISOString(),
  });
  expect(upsert.error?.code).toBe(DENIED);
  const removed = await student.from("profiles").delete().eq("id", studentId);
  expect(removed.error?.code).toBe(DENIED);

  // Users can edit this metadata, so nothing may trust it.
  await student.auth.updateUser({ data: { role: "teacher" } });
  await student.auth.refreshSession();
  const { error } = await student
    .from("classrooms")
    .insert({ teacher_id: studentId, name: "Mine", join_code: "ABC123" });
  expect(error?.code).toBe(DENIED);
  expect((await profile())?.role).toBe("student");
}, 20_000);

it("a user can change the name, language and timezone", async () => {
  const { error } = await student
    .from("profiles")
    .update({ name: "নতুন নাম", language: "bn", timezone: "Europe/London" })
    .eq("id", studentId);
  expect(error).toBeNull();
  expect(await profile()).toMatchObject({ name: "নতুন নাম", language: "bn" });
});

it("a student cannot write to any teacher table", async () => {
  const question = {
    owner_id: studentId,
    type: "short",
    difficulty: "easy",
    prompt: "?",
  } as const;
  const id = crypto.randomUUID();
  const stars = await student.from("topic_stats").insert({
    owner_id: studentId,
    topic_id: id,
    papers_with_topic: 1,
    total_papers: 1,
    score: 1,
    stars: 5,
  });
  expect(stars.error?.code).toBe(DENIED);
  for (const { error } of [
    await student.from("question_bank").insert({ ...question, answer: {} }),
    await student.from("exams").insert({ owner_id: studentId, title: "x" }),
    await student
      .from("exam_questions")
      .insert({ ...question, exam_id: id, marks: 1 }),
    await student
      .from("exam_answer_keys")
      .insert({ owner_id: studentId, question_id: id, answer: {} }),
    await student
      .from("classroom_members")
      .insert({ classroom_id: id, student_id: studentId }),
    await student.from("ai_usage").insert({
      user_id: studentId,
      feature: "x",
      model: "x",
      status: "success",
    }),
  ]) {
    expect(error?.code).toBe(DENIED);
  }
});
