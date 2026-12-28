import { CircleAlert, CircleCheck, Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "./card";

const ICONS = {
  empty: { Icon: Inbox, color: "text-muted" },
  error: { Icon: CircleAlert, color: "text-danger" },
  success: { Icon: CircleCheck, color: "text-primary" },
};

/** The empty, error and success states every screen needs. */
export function StatePanel({
  kind,
  title,
  children,
  action,
}: {
  kind: keyof typeof ICONS;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const { Icon, color } = ICONS[kind];
  return (
    <Card
      solid
      role={kind === "error" ? "alert" : "status"}
      className="flex flex-col items-center gap-3 text-center"
    >
      <Icon aria-hidden className={`size-10 ${color}`} />
      <p className="text-xl font-semibold">{title}</p>
      {children && <div className="max-w-prose text-muted">{children}</div>}
      {action}
    </Card>
  );
}

/** The loading state. The label is for screen readers. */
export function LoadingPanel({ label }: { label: string }) {
  return (
    <Card solid role="status" className="flex flex-col gap-3">
      <span className="sr-only">{label}</span>
      {["w-2/5", "w-full", "w-4/5"].map((width) => (
        <span
          key={width}
          aria-hidden
          className={`skeleton h-4 rounded-full bg-line ${width}`}
        />
      ))}
    </Card>
  );
}
