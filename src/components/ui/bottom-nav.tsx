import type { LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; Icon: LucideIcon };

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
        {items.map(({ href, label: text, Icon }) => (
          <li key={href} className="flex-1">
            <a
              href={href}
              className="motion-ui flex min-h-14 flex-col items-center justify-center gap-1 rounded-card text-sm font-medium active:scale-95"
            >
              <Icon aria-hidden className="size-5" />
              {text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
