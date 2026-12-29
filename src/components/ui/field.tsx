"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Labels = { label: string; hint?: string; error?: string };

const CONTROL =
  "min-h-11 w-full rounded-control border border-control bg-surface px-4 text-base text-text placeholder:text-muted";

/** The label, hint and error around a control, all linked to it. */
function Labelled({
  label,
  hint,
  error,
  children,
}: Labels & {
  children: (props: {
    id: string;
    "aria-invalid"?: true;
    "aria-describedby"?: string;
  }) => ReactNode;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy || undefined,
      })}
      {hint && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}

export function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="text-sm font-medium text-danger">
      Error: {children}
    </p>
  );
}

/** A text input that cannot be used without a visible label. */
export function Field({
  label,
  hint,
  error,
  className,
  ...props
}: Omit<ComponentProps<"input">, "id"> & Labels) {
  return (
    <Labelled label={label} hint={hint} error={error}>
      {(control) => (
        <input
          {...control}
          className={cn(CONTROL, error && "border-danger", className)}
          {...props}
        />
      )}
    </Labelled>
  );
}

export function SelectField({
  label,
  hint,
  error,
  className,
  ...props
}: Omit<ComponentProps<"select">, "id"> & Labels) {
  return (
    <Labelled label={label} hint={hint} error={error}>
      {(control) => (
        <select
          {...control}
          className={cn(CONTROL, error && "border-danger", className)}
          {...props}
        />
      )}
    </Labelled>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  className,
  ...props
}: Omit<ComponentProps<"textarea">, "id"> & Labels) {
  return (
    <Labelled label={label} hint={hint} error={error}>
      {(control) => (
        <textarea
          {...control}
          rows={4}
          className={cn(
            CONTROL,
            "field-sizing-content max-h-96 min-h-24 py-3",
            error && "border-danger",
            className,
          )}
          {...props}
        />
      )}
    </Labelled>
  );
}
