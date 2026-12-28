"use client";

import Link from "next/link";
import { useEffect } from "react";
import { MessagePage } from "@/components/site-chrome";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  // The digest finds the matching server log. The message is never shown.
  const digest =
    error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <MessagePage>
      <h1 className="text-3xl font-bold">Something went wrong</h1>
      <p className="text-muted">
        This page could not be shown. Trying again often helps.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={() => retry()}>Try again</Button>
        <Button asChild variant="glass">
          <Link href="/">Go to the home page</Link>
        </Button>
      </div>
      {digest && (
        <p className="text-base text-muted">Error reference: {digest}</p>
      )}
    </MessagePage>
  );
}
