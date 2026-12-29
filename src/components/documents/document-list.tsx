import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import type { Database } from "@/lib/supabase/database.types";
import { StatusBadge } from "./status-badge";

export type ListedDocument = {
  id: string;
  status: Database["public"]["Enums"]["document_status"];
  title: string;
  detail: string;
};

export function DocumentList({ documents }: { documents: ListedDocument[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {documents.map(({ id, status, title, detail }) => (
        <li key={id}>
          <Card solid className="p-0">
            <Link
              href={`/student/documents/${id}`}
              className="flex min-h-11 items-center gap-3 rounded-card p-4"
            >
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
                <span className="min-w-0 flex-1 basis-48">
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-muted">{detail}</span>
                </span>
                <StatusBadge status={status} />
              </span>
              <ChevronRight aria-hidden className="size-5 shrink-0" />
            </Link>
          </Card>
        </li>
      ))}
    </ul>
  );
}
