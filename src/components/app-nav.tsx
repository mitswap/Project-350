"use client";

import { House, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BottomNav } from "./ui/bottom-nav";
import { Button } from "./ui/button";

const LABEL = "Main menu";

function useItems(home: string) {
  const pathname = usePathname();
  return [
    { href: home, label: "Home", Icon: House },
    { href: "/profile", label: "Profile", Icon: UserRound },
  ].map((item) => ({ ...item, current: pathname === item.href }));
}

export function AppTopNav({ home }: { home: string }) {
  return (
    <nav aria-label={LABEL} className="hidden md:block">
      <ul className="flex">
        {useItems(home).map(({ href, label, current }) => (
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

export function AppBottomNav({ home }: { home: string }) {
  return <BottomNav items={useItems(home)} label={LABEL} />;
}
