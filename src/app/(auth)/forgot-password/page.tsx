import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AuthCard } from "@/components/account/auth-card";
import { ForgotPasswordForm } from "@/components/account/auth-form";
import { Button } from "@/components/ui/button";
import { parseEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Forgot password" };

/** Exists only when the owner has set up an email service. */
export default function ForgotPasswordPage() {
  if (parseEnv(process.env).PASSWORD_RESET_EMAIL !== "on") notFound();
  return (
    <AuthCard
      title="Forgot password"
      intro="We will email you a link to choose a new one."
    >
      <ForgotPasswordForm />
      <Button asChild variant="ghost" className="self-start">
        <Link href="/login">Back to log in</Link>
      </Button>
    </AuthCard>
  );
}
