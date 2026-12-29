import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthCard } from "@/components/account/auth-card";
import {
  DeleteAccountForm,
  OnboardingForm,
} from "@/components/account/profile-forms";
import { SignOutButton } from "@/components/account/sign-out-button";
import { SiteHeader } from "@/components/site-chrome";
import { Disclosure } from "@/components/ui/disclosure";
import { LoadingPanel } from "@/components/ui/state-panel";
import { HOME } from "@/lib/auth/paths";
import { getViewer } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Set up your account" };

async function Onboarding() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (viewer.profile) redirect(HOME[viewer.profile.role]);
  return (
    <>
      <OnboardingForm suggestedName={viewer.suggestedName} />
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-base text-muted">
        <p className="min-w-0">Logged in as {viewer.email}</p>
        <SignOutButton />
      </div>
      <Disclosure
        summary={
          <h2 className="text-lg font-semibold">Delete this account instead</h2>
        }
      >
        <DeleteAccountForm />
      </Disclosure>
    </>
  );
}

export default function OnboardingPage() {
  return (
    <>
      <SiteHeader />
      <main className="flex w-full flex-1 flex-col items-center gutter py-10">
        <AuthCard
          title="Set up your account"
          intro="One short form, only once."
        >
          <Suspense fallback={<LoadingPanel label="Loading the form" />}>
            <Onboarding />
          </Suspense>
        </AuthCard>
      </main>
    </>
  );
}
