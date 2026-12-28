import { CircleAlert, CircleCheck } from "lucide-react";
import type { ReactNode } from "react";

/** A short result next to a form. The icon and words carry the meaning too. */
export function Message({
  kind,
  children,
}: {
  kind: "error" | "success";
  children: ReactNode;
}) {
  const Icon = kind === "error" ? CircleAlert : CircleCheck;
  return (
    <p
      role={kind === "error" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-control border bg-surface p-4 text-base ${
        kind === "error" ? "border-danger text-danger" : "border-primary"
      }`}
    >
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}
