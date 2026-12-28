import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { AuthCard, GoogleOption } from "@/components/account/auth-card";
import { SignupForm } from "@/components/account/auth-form";
import { Button } from "@/components/ui/button";
import { LoadingPanel } from "@/components/ui/state-panel";

export const metadata: Metadata = { title: "Create an account" };

async function SignupOptions() {
  // Google may be switched on later, so do not fix the answer at build time.
  await connection();
  return (
    <>
      <GoogleOption next="/onboarding" />
      <SignupForm />
    </>
  );
}

export default function SignupPage() {
  return (
    <AuthCard
      title="Create an account"
      intro="Free, for university students and teachers aged 18 or over."
    >
      <Suspense fallback={<LoadingPanel label="Loading the sign-up form" />}>
        <SignupOptions />
      </Suspense>
      <Button asChild variant="ghost" className="self-start">
        <Link href="/login">I already have an account</Link>
      </Button>
    </AuthCard>
  );
}
