import type { Metadata } from "next";
import Link from "next/link";
import {
  DeleteAccountForm,
  ProfileForm,
} from "@/components/account/profile-forms";
import { SignOutButton } from "@/components/account/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Disclosure } from "@/components/ui/disclosure";
import { requireProfile } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Profile" };

const WHAT_IS_DELETED = {
  student:
    "This deletes your papers, stars, chats, routine and files for good. It cannot be undone.",
  teacher:
    "This deletes your classes, syllabi, exams and files for good, and your students lose access to them. It cannot be undone.",
};

export default async function ProfilePage() {
  const { email, profile } = await requireProfile();
  const { role, name, language, timezone } = profile;
  const timezones = [
    ...new Set([timezone, "UTC", ...Intl.supportedValuesOf("timeZone")]),
  ].sort();

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold md:text-4xl">Profile</h1>
        <Badge tone="primary">
          {role === "student" ? "Student" : "Teacher"}
        </Badge>
      </div>
      <Card solid className="flex flex-col gap-6">
        <p className="text-muted">Logged in as {email}</p>
        <ProfileForm
          name={name}
          language={language}
          timezone={timezone}
          timezones={timezones}
        />
      </Card>
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="glass">
          <Link href="/profile/password">Set a new password</Link>
        </Button>
        <SignOutButton />
      </div>
      <Disclosure
        summary={<h2 className="text-lg font-semibold">Delete account</h2>}
      >
        <div className="flex flex-col gap-5">
          <p className="text-muted">{WHAT_IS_DELETED[role]}</p>
          <DeleteAccountForm />
        </div>
      </Disclosure>
    </>
  );
}
