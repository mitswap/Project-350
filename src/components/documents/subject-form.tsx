"use client";

import { ActionForm } from "@/components/account/action-form";
import { Field } from "@/components/ui/field";
import { createSubject } from "@/lib/documents/actions";

export function SubjectForm() {
  return (
    <ActionForm action={createSubject} submit="Add subject" pending="Adding…">
      {(errors) => (
        <Field
          label="Subject name"
          name="name"
          autoComplete="off"
          maxLength={120}
          placeholder="Data Structures"
          error={errors.name}
        />
      )}
    </ActionForm>
  );
}
