"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth/viewer";
import { adminClient } from "@/lib/supabase/admin";
import { serverClient } from "@/lib/supabase/server";
import { matchSubject } from "./match";

const id = z.uuid();

/** Starts or continues the job. Harmless if it is still running. */
export async function resumeMatching(subjectId: string) {
  const viewer = await requireRole("student");
  const subject = id.parse(subjectId);
  after(() => matchSubject(adminClient(), viewer.id, subject));
}

export async function retryMatching(subjectId: string) {
  const viewer = await requireRole("student");
  const subject = id.parse(subjectId);
  const supabase = await serverClient();
  // Before the page refreshes, so that it shows the progress.
  const { error } = await supabase
    .from("subjects")
    .update({ matching_error: null })
    .match({ id: subject, owner_id: viewer.id });
  if (error) throw new Error(error.message);
  after(() => matchSubject(adminClient(), viewer.id, subject));
  refresh();
}

/** The student's own decision. Null: this question is outside the syllabus. */
export async function setQuestionTopic(
  questionId: string,
  topicId: string | null,
): Promise<{ error?: string }> {
  await requireRole("student");
  const supabase = await serverClient();
  const { error } = await supabase.rpc("set_question_topic", {
    p_question: id.parse(questionId),
    // The generated type does not know that the argument may be null.
    p_topic: id.nullable().parse(topicId) as string,
  });
  if (error) {
    console.error("Correcting a match failed:", error.message);
    return {
      error:
        error.code === "P0002"
          ? "The syllabus has changed. Reload the page."
          : "That did not work. Please try again.",
    };
  }
  refresh();
  return {};
}
