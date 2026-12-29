"use client";

import { startTransition, useActionState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import type { FormState } from "@/lib/account/schemas";

/** A form for a server action, with its waiting, error and success states. */
export function ActionForm({
  action,
  submit,
  pending: pendingText,
  danger = false,
  children,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  submit: string;
  pending: string;
  danger?: boolean;
  children: (errors: Record<string, string>) => ReactNode;
}) {
  const [state, dispatch, pending] = useActionState(action, { status: "idle" });
  return (
    <form
      method="post"
      noValidate
      className="flex flex-col gap-5"
      // Not the "action" prop: React would empty the form after an error.
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        startTransition(() => dispatch(form));
      }}
    >
      {children((!pending && state.fields) || {})}
      {state.message && !pending && state.status !== "idle" && (
        <Message kind={state.status}>{state.message}</Message>
      )}
      <Button
        type="submit"
        variant={danger ? "danger" : "primary"}
        disabled={pending}
      >
        {pending ? pendingText : submit}
      </Button>
    </form>
  );
}
