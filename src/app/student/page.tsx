import type { Metadata } from "next";
import { StartPage } from "@/components/account/start-page";
import { requireRole } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Student home" };

export default async function StudentPage() {
  const { profile } = await requireRole("student");
  return (
    <StartPage name={profile.name} role="Student">
      Uploading your syllabus and past papers is not open yet: this part of
      EasyPrep is still being built.
    </StartPage>
  );
}
