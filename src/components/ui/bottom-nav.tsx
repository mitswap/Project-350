import type { LucideIcon } from "lucide-react";
import Link from "next/link";

export type NavItem = {
  href: string;
  label: string;
  Icon: LucideIcon;
  current?: boolean;
};

/** Phone navigation, kept clear of the home bar. Hidden from 768 px up. */
export function BottomNav({
  items,
  label,
}: {
  items: NavItem[];
  label: string;
}) {
  return (
    <nav
      aria-label={label}
      className="glass-strong fixed inset-x-0 bottom-0 z-40 rounded-t-card pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] md:hidden"
    >
      <ul className="mx-auto flex max-w-md">
        {items.map(({ href, label: text, Icon, current }) => (
          <li key={href} className="flex-1">
            <Link
              href={href}
              aria-current={current ? "page" : undefined}
              className="motion-ui flex aria-[current=page]:text-primary aria-[current=page]:underline min-h-14 flex-col items-center justify-center gap-1 rounded-card text-sm font-medium active:scale-95"
            >
              <Icon aria-hidden className="size-5" />
              {text}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
