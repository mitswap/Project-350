import { connection } from "next/server";
import { Suspense } from "react";

async function Crash(): Promise<never> {
  await connection();
  throw new Error("Deliberate error to show the error page");
}

/** Development only: shows the real error page. */
export default function CrashPage() {
  return (
    <Suspense>
      <Crash />
    </Suspense>
  );
}
