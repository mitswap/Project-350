"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import type { FormState } from "@/lib/account/schemas";
import {
  deleteDocument,
  deleteFileOnly,
  deleteSubject,
  retryDocument,
  reviewByHand,
} from "@/lib/documents/actions";
import { deleteThread } from "@/lib/tutor/actions";

const FAILED = "That did not work. Please try again.";

function ServerButton({
  action,
  children,
  pending,
  confirm,
  variant,
}: {
  action: () => Promise<FormState | void>;
  children: string;
  pending: string;
  /** Asks this first, in place. */
  confirm?: string;
  variant?: "primary" | "glass" | "danger";
}) {
  const [isAsking, setIsAsking] = useState(false);
  const [result, setResult] = useState<FormState>();
  const [isPending, startTransition] = useTransition();
  const run = () =>
    startTransition(async () => {
      try {
        const state = await action();
        if (state) setResult(state);
      } catch {
        setResult({ status: "error", message: FAILED });
      }
      setIsAsking(false);
    });

  return (
    <div className="flex flex-col items-start gap-3">
      {isAsking ? (
        <div className="flex flex-col gap-3">
          <p role="alert">{confirm}</p>
          <div className="flex flex-wrap gap-3">
            <Button variant={variant} disabled={isPending} onClick={run}>
              {isPending ? pending : "Yes, delete"}
            </Button>
            <Button
              variant="glass"
              disabled={isPending}
              onClick={() => setIsAsking(false)}
            >
              Keep it
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant={variant}
          disabled={isPending}
          onClick={() => (confirm ? setIsAsking(true) : run())}
        >
          {isPending ? pending : children}
        </Button>
      )}
      {result?.message && result.status !== "idle" && !isPending && (
        <Message kind={result.status}>{result.message}</Message>
      )}
    </div>
  );
}

export const RetryButton = ({ id }: { id: string }) => (
  <ServerButton action={() => retryDocument(id)} pending="Starting…">
    Try again
  </ServerButton>
);

export const ByHandButton = ({ id }: { id: string }) => (
  <ServerButton
    action={() => reviewByHand(id)}
    pending="Opening…"
    variant="glass"
  >
    Type it by hand
  </ServerButton>
);

export const DeleteDocumentButton = ({
  id,
  label,
  what,
}: {
  id: string;
  label: string;
  what: string;
}) => (
  <ServerButton
    action={() => deleteDocument(id)}
    pending="Deleting…"
    variant="danger"
    confirm={`Delete ${what} for good? This cannot be undone.`}
  >
    {label}
  </ServerButton>
);

export const DeleteFileButton = ({ id }: { id: string }) => (
  <ServerButton
    action={() => deleteFileOnly(id)}
    pending="Deleting…"
    variant="glass"
    confirm="Delete only the file? This frees storage, and everything you saved from it stays."
  >
    Delete only the file
  </ServerButton>
);

export const DeleteSubjectButton = ({ id }: { id: string }) => (
  <ServerButton
    action={() => deleteSubject(id)}
    pending="Deleting…"
    variant="danger"
    confirm="Delete this subject with its syllabus, papers and files for good? This cannot be undone."
  >
    Delete subject
  </ServerButton>
);

export const DeleteChatButton = ({ id }: { id: string }) => (
  <ServerButton
    action={() => deleteThread(id)}
    pending="Deleting…"
    variant="danger"
    confirm="Delete this chat for good? This cannot be undone."
  >
    Delete chat
  </ServerButton>
);
