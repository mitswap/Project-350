import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { LoadingPanel } from "@/components/ui/state-panel";
import { requireProfile } from "@/lib/auth/viewer";

async function ProfileShell({ children }: { children: ReactNode }) {
  const { profile } = await requireProfile();
  return <AppShell role={profile.role}>{children}</AppShell>;
}

/** Shared by both roles, so the menu waits until the role is known. */
export default function ProfileLayout({ children }: LayoutProps<"/profile">) {
  return (
    <Suspense
      fallback={
        <AppShell role={null}>
          <LoadingPanel label="Loading your profile" />
        </AppShell>
      }
    >
      <ProfileShell>{children}</ProfileShell>
    </Suspense>
  );
}
