import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { isGoogleEnabled } from "@/lib/auth/google";
import { parseEnv } from "@/lib/env";
import { GoogleButton } from "./auth-form";

/** The card used by every page before a user has a profile. */
export function AuthCard({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <Card solid className="flex w-full max-w-lg flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">{title}</h1>
        {intro && <p className="text-muted">{intro}</p>}
      </div>
      {children}
    </Card>
  );
}

export async function GoogleOption({ next }: { next: string }) {
  const env = parseEnv(process.env);
  const enabled = await isGoogleEnabled(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
  if (!enabled) return null;
  return (
    <>
      <GoogleButton next={next} />
      <p className="text-center text-base text-muted">or use your email</p>
    </>
  );
}
