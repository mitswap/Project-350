"use client";

import { MessageCirclePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

/** The chat gets its address here, and is saved with its first question. */
export function NewChatButton({
  subjectId,
  children = "Ask the tutor",
  variant,
}: {
  /** Null: about all subjects. */
  subjectId: string | null;
  children?: string;
  variant?: "primary" | "glass";
}) {
  const router = useRouter();
  return (
    <Button
      variant={variant}
      onClick={() =>
        router.push(
          `/student/tutor/${crypto.randomUUID()}?subject=${subjectId ?? "all"}`,
        )
      }
    >
      <MessageCirclePlus aria-hidden />
      {children}
    </Button>
  );
}
