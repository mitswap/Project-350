"use client";

import { useEffect, useLayoutEffect } from "react";
import { Button } from "@/components/ui/button";
import { BOOT_SCRIPT, restoreTheme } from "@/lib/theme";
import "./globals.css";

/** Replaces the whole document when the root layout itself fails. */
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useLayoutEffect(restoreTheme, []);
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <head>
        <title>Something went wrong | EasyPrep</title>
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col items-center justify-center gap-5 p-6 text-center text-lg">
        <h1 className="text-3xl font-bold">Something went wrong</h1>
        <p className="text-muted">
          EasyPrep could not start. Please try again.
        </p>
        <Button onClick={() => retry()}>Try again</Button>
      </body>
    </html>
  );
}
