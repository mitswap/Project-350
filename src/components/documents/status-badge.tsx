import { CircleAlert, CircleCheck, Loader, PencilLine } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Database } from "@/lib/supabase/database.types";

type Status = Database["public"]["Enums"]["document_status"];

const STATUS = {
  uploaded: { text: "Waiting", tone: "neutral", Icon: Loader },
  extracting: { text: "Reading", tone: "neutral", Icon: Loader },
  structuring: { text: "Sorting", tone: "neutral", Icon: Loader },
  review: { text: "Needs your review", tone: "accent", Icon: PencilLine },
  ready: { text: "Ready", tone: "primary", Icon: CircleCheck },
  failed: { text: "Failed", tone: "accent", Icon: CircleAlert },
} as const satisfies Record<Status, object>;

export function StatusBadge({ status }: { status: Status }) {
  const { text, tone, Icon } = STATUS[status];
  return (
    <Badge tone={tone}>
      <Icon aria-hidden />
      {text}
    </Badge>
  );
}
