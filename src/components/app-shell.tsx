import { Suspense, type ReactNode } from "react";
import { HOME, type Role } from "@/lib/auth/paths";
import { requireRole } from "@/lib/auth/viewer";
import { AppBottomNav, AppTopNav } from "./app-nav";
import { SiteHeader } from "./site-chrome";
import { LoadingPanel } from "./ui/state-panel";

/** The frame of every signed-in page. `role` is null while it is unknown. */
export function AppShell({
  role,
  children,
}: {
  role: Role | null;
  children: ReactNode;
}) {
  const home = role ? HOME[role] : "/home";
  return (
    <>
      <div className="contents print:hidden">
        <SiteHeader home={home}>
          <AppTopNav home={home} />
        </SiteHeader>
      </div>
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 gutter pt-8 pb-28 md:pb-12">
        {children}
      </main>
      <div className="contents print:hidden">
        <AppBottomNav home={home} />
      </div>
    </>
  );
}

async function RoleGate({
  role,
  children,
}: {
  role: Role;
  children: ReactNode;
}) {
  await requireRole(role);
  return children;
}

/** The layout of one role's pages. Each page must call requireRole as well. */
export function RoleLayout({
  role,
  children,
}: {
  role: Role;
  children: ReactNode;
}) {
  return (
    <AppShell role={role}>
      <Suspense fallback={<LoadingPanel label="Loading" />}>
        <RoleGate role={role}>{children}</RoleGate>
      </Suspense>
    </AppShell>
  );
}
