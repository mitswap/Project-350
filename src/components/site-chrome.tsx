import { Star } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ThemeToggle } from "./theme-toggle";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-2 text-xl font-bold"
    >
      <span className="grid size-9 place-items-center rounded-control bg-primary text-on-primary">
        <Star aria-hidden className="size-5 fill-current" />
      </span>
      EasyPrep
    </Link>
  );
}

/** `home` is where the logo leads: the start page of a signed-in user. */
export function SiteHeader({
  home,
  children,
}: {
  home?: string;
  children?: ReactNode;
}) {
  return (
    <header className="sticky top-0 gutter z-40 pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="glass-strong mx-auto flex max-w-6xl items-center justify-between gap-4 rounded-card px-4 py-2">
        <Logo href={home} />
        <div className="flex items-center gap-2">
          {children}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

/** The centred message used by the 404 and error pages. */
export function MessagePage({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-5 gutter py-16 text-center">
        {children}
      </main>
    </>
  );
}
