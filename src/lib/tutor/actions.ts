"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/lib/account/schemas";
import { requireRole } from "@/lib/auth/viewer";
import { serverClient } from "@/lib/supabase/server";

export async function deleteThread(threadId: string): Promise<FormState> {
  const viewer = await requireRole("student");
  const supabase = await serverClient();
  const { error } = await supabase
    .from("chat_threads")
    .delete()
    .match({ id: z.uuid().parse(threadId), owner_id: viewer.id });
  if (error) {
    console.error("Deleting a chat failed:", error.message);
    return {
      status: "error",
      message: "That did not work. Please try again.",
    };
  }
  redirect("/student/tutor");
}
