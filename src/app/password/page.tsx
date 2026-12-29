import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthCard } from "@/components/account/auth-card";
import { NewPasswordForm } from "@/components/account/auth-form";
import { SiteHeader } from "@/components/site-chrome";
import { Button } from "@/components/ui/button";
import { LoadingPanel } from "@/components/ui/state-panel";
import { getViewer } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Set a new password" };

/** Needs only a login: a reset link must work before onboarding too. */
async function Password() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  return (
    <>
      <p className="text-muted">
        For {viewer.email}. You can then log in with this email and password.
      </p>
      <NewPasswordForm />
    </>
  );
}

export default function PasswordPage() {
  return (
    <>
      <SiteHeader home="/home" />
      <main className="flex w-full flex-1 flex-col items-center gutter py-10">
        <AuthCard title="Set a new password">
          <Suspense fallback={<LoadingPanel label="Loading the form" />}>
            <Password />
          </Suspense>
          <Button asChild variant="ghost" className="self-start">
            {/* A route handler, not a page, so not a Next.js link. */}
            <a href="/home">Back to EasyPrep</a>
          </Button>
        </AuthCard>
      </main>
    </>
  );
}
