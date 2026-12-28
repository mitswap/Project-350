import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-chrome";
import { Styleguide } from "./styleguide";

export const metadata: Metadata = { title: "Styleguide" };

/**
 * Development only. next.config.ts treats ".dev.tsx" files as pages only under
 * `next dev`, so this route does not exist in the deployed app.
 */
export default function StyleguidePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl px-4 pt-10 pb-28">
        <Styleguide />
      </main>
    </>
  );
}
