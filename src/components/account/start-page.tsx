import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatePanel } from "@/components/ui/state-panel";

export function StartPage({
  name,
  role,
  children,
}: {
  name: string;
  role: string;
  children: ReactNode;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="min-w-0 text-3xl font-bold md:text-4xl">
          Hello, {name}
        </h1>
        <Badge tone="primary">{role}</Badge>
      </div>
      <StatePanel
        kind="empty"
        title="Your account is ready"
        action={
          <Button asChild>
            <Link href="/profile">Check your profile</Link>
          </Button>
        }
      >
        <p>{children}</p>
      </StatePanel>
    </>
  );
}
