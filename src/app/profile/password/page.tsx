import type { Metadata } from "next";
import Link from "next/link";
import { NewPasswordForm } from "@/components/account/auth-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Set a new password" };

export default async function PasswordPage() {
  const { email } = await requireProfile();
  return (
    <>
      <h1 className="text-3xl font-bold md:text-4xl">Set a new password</h1>
      <Card solid className="flex flex-col gap-6">
        <p className="text-muted">
          For {email}. You can then log in with this email and password.
        </p>
        <NewPasswordForm />
      </Card>
      <Button asChild variant="ghost" className="self-start">
        <Link href="/profile">Back to profile</Link>
      </Button>
    </>
  );
}
