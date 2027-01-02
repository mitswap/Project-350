"use client";

import { House, MessagesSquare, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { HOME } from "@/lib/auth/paths";
import { BottomNav } from "./ui/bottom-nav";
import { Button } from "./ui/button";

const LABEL = "Main menu";
const TUTOR = "/student/tutor";

type MenuProps = { home: string; pathname?: string };

const itemsFor = ({ home, pathname }: MenuProps) =>
  [
    { href: home, label: "Home", Icon: House },
    ...(home === HOME.student
      ? [{ href: TUTOR, label: "Tutor", Icon: MessagesSquare }]
      : []),
    { href: "/profile", label: "Profile", Icon: UserRound },
  ].map((item) => ({
    ...item,
    current:
      pathname === item.href ||
      (item.href === TUTOR && !!pathname?.startsWith(`${TUTOR}/`)),
  }));

function TopMenu(props: MenuProps) {
  return (
    <nav aria-label={LABEL} className="hidden md:block">
      <ul className="flex">
        {itemsFor(props).map(({ href, label, current }) => (
          <li key={href}>
            <Button asChild variant="ghost">
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className="aria-[current=page]:underline"
              >
                {label}
              </Link>
            </Button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

const BottomMenu = (props: MenuProps) => (
  <BottomNav items={itemsFor(props)} label={LABEL} />
);

/**
 * The address of a page such as /student/subjects/[id] is not known when its
 * frame is prepared. The menu works at once, and marks the page a moment later.
 */
function withPathname(Menu: (props: MenuProps) => React.ReactNode) {
  function Current({ home }: { home: string }) {
    return <Menu home={home} pathname={usePathname()} />;
  }
  return function AppMenu({ home }: { home: string }) {
    return (
      <Suspense fallback={<Menu home={home} />}>
        <Current home={home} />
      </Suspense>
    );
  };
}

export const AppTopNav = withPathname(TopMenu);
export const AppBottomNav = withPathname(BottomMenu);
