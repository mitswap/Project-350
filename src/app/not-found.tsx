import type { Metadata } from "next";
import Link from "next/link";
import { MessagePage } from "@/components/site-chrome";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <MessagePage>
      <p className="text-6xl font-extrabold text-primary">404</p>
      <h1 className="text-3xl font-bold">This page is not in the syllabus</h1>
      <p className="text-muted">
        The address may be mistyped, or the page may have moved.
      </p>
      <Button asChild>
        <Link href="/">Go to the home page</Link>
      </Button>
    </MessagePage>
  );
}
