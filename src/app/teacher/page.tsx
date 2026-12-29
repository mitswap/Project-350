import type { Metadata } from "next";
import { StartPage } from "@/components/account/start-page";
import { requireRole } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Teacher home" };

export default async function TeacherPage() {
  const { profile } = await requireRole("teacher");
  return (
    <StartPage name={profile.name} role="Teacher">
      Creating a class and its syllabus is not open yet: this part of EasyPrep
      is still being built.
    </StartPage>
  );
}
