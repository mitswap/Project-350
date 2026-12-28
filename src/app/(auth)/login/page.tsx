import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthCard, GoogleOption } from "@/components/account/auth-card";
import { LoginForm } from "@/components/account/auth-form";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { LoadingPanel } from "@/components/ui/state-panel";
import { loginNotice } from "@/lib/auth/messages";
import { safeNextPath } from "@/lib/auth/paths";
import { parseEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Log in" };

type Props = Pick<PageProps<"/login">, "searchParams">;

async function LoginOptions({ searchParams }: Props) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const notice = loginNotice(params.notice);
  return (
    <>
      {notice && <Message kind={notice.kind}>{notice.text}</Message>}
      <GoogleOption next={next} />
      <LoginForm next={next} />
    </>
  );
}

export default function LoginPage({ searchParams }: Props) {
  const canReset = parseEnv(process.env).PASSWORD_RESET_EMAIL === "on";
  return (
    <AuthCard title="Log in">
      <Suspense fallback={<LoadingPanel label="Loading the login form" />}>
        <LoginOptions searchParams={searchParams} />
      </Suspense>
      <div className="flex flex-wrap gap-x-2">
        <Button asChild variant="ghost">
          <Link href="/signup">Create an account</Link>
        </Button>
        {canReset && (
          <Button asChild variant="ghost">
            <Link href="/forgot-password">Forgot password</Link>
          </Button>
        )}
      </div>
    </AuthCard>
  );
}
