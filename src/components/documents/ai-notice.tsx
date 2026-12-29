"use client";

import { ShieldCheck } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Message } from "@/components/ui/message";
import { acceptAiNotice } from "@/lib/documents/actions";

/** Shown in place of the first upload form. The server checks the answer too. */
export function AiNotice() {
  const [isPending, startTransition] = useTransition();
  const [hasFailed, setHasFailed] = useState(false);
  return (
    <Card solid className="flex flex-col gap-4">
      <h3 className="flex items-center gap-3 text-lg font-semibold">
        <ShieldCheck aria-hidden className="size-6 shrink-0 text-primary" />
        Before your first upload
      </h3>
      <ul className="flex list-disc flex-col gap-2 pl-5">
        <li>
          EasyPrep sends the content of your papers and syllabi to free AI
          services from Google and Groq.
        </li>
        <li>
          Google may use it to improve its products, and people may read it.
        </li>
        <li>
          We never send your name, email or account. But everything in the file
          is sent, also hidden details such as where a photo was taken. So do
          not upload anything private, such as answer sheets with names or ID
          numbers.
        </li>
        <li>
          Your files stay private to your account, and you can delete them.
        </li>
      </ul>
      {hasFailed && (
        <Message kind="error">That did not work. Please try again.</Message>
      )}
      <Button
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            try {
              await acceptAiNotice();
            } catch {
              setHasFailed(true);
            }
          })
        }
      >
        {isPending ? "Saving…" : "I understand"}
      </Button>
    </Card>
  );
}
