"use client";

import { GraduationCap, Users } from "lucide-react";
import { useId, useSyncExternalStore } from "react";
import { Field, FieldError, SelectField } from "@/components/ui/field";
import {
  deleteMyAccount,
  finishOnboarding,
  saveProfile,
} from "@/lib/account/actions";
import { LANGUAGES } from "@/lib/account/schemas";
import { ActionForm } from "./action-form";

const LANGUAGE_HINT =
  "For answers and questions. The menus are always in English.";

function LanguageField(props: { defaultValue?: string; error?: string }) {
  return (
    <SelectField
      label="Study language"
      name="language"
      hint={LANGUAGE_HINT}
      {...props}
    >
      {Object.entries(LANGUAGES).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </SelectField>
  );
}

const ROLES = [
  {
    value: "student",
    label: "Student",
    text: "Study from past papers.",
    Icon: GraduationCap,
  },
  {
    value: "teacher",
    label: "Teacher",
    text: "Run classes and write exams.",
    Icon: Users,
  },
];

function RoleField({ error }: { error?: string }) {
  const errorId = useId();
  return (
    <fieldset
      aria-describedby={error ? errorId : undefined}
      className="flex flex-col gap-3"
    >
      <legend className="mb-2 font-medium">
        I am a…{" "}
        <span className="text-muted">(this cannot be changed later)</span>
      </legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {ROLES.map(({ value, label, text, Icon }) => (
          <label
            key={value}
            className="flex min-h-11 cursor-pointer items-start gap-3 rounded-control border border-control bg-surface p-4 has-checked:border-primary has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-primary"
          >
            <input
              type="radio"
              name="role"
              value={value}
              className="mt-1 size-5 shrink-0 accent-primary"
            />
            <span className="flex flex-col">
              <span className="flex items-center gap-2 font-semibold">
                <Icon aria-hidden className="size-5 text-primary" />
                {label}
              </span>
              <span className="text-base text-muted">{text}</span>
            </span>
          </label>
        ))}
      </div>
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </fieldset>
  );
}

function AdultField({ error }: { error?: string }) {
  const errorId = useId();
  return (
    <div className="flex flex-col gap-2">
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          name="adult"
          value="yes"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="size-6 shrink-0 accent-primary"
        />
        I am 18 years old or over.
      </label>
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}

const deviceTimezone = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
const neverChanges = () => () => {};

export function OnboardingForm({ suggestedName }: { suggestedName: string }) {
  const timezone = useSyncExternalStore(
    neverChanges,
    deviceTimezone,
    () => "UTC",
  );

  return (
    <ActionForm
      action={finishOnboarding}
      submit="Start using EasyPrep"
      pending="Setting up…"
    >
      {(errors) => (
        <>
          <RoleField error={errors.role} />
          <Field
            label="Name"
            name="name"
            autoComplete="name"
            maxLength={80}
            defaultValue={suggestedName}
            error={errors.name}
          />
          <LanguageField error={errors.language} />
          {/* Taken from the device. It can be changed on the profile page. */}
          <input type="hidden" name="timezone" value={timezone} />
          <AdultField error={errors.adult} />
        </>
      )}
    </ActionForm>
  );
}

export function ProfileForm({
  name,
  language,
  timezone,
  timezones,
}: {
  name: string;
  language: string;
  timezone: string;
  timezones: string[];
}) {
  return (
    <ActionForm action={saveProfile} submit="Save changes" pending="Saving…">
      {(errors) => (
        <>
          <Field
            label="Name"
            name="name"
            autoComplete="name"
            maxLength={80}
            defaultValue={name}
            error={errors.name}
          />
          <LanguageField defaultValue={language} error={errors.language} />
          <SelectField
            label="Timezone"
            name="timezone"
            defaultValue={timezone}
            error={errors.timezone}
          >
            {timezones.map((zone) => (
              <option key={zone}>{zone}</option>
            ))}
          </SelectField>
        </>
      )}
    </ActionForm>
  );
}

export function DeleteAccountForm() {
  return (
    <ActionForm
      action={deleteMyAccount}
      submit="Delete my account"
      pending="Deleting…"
      danger
    >
      {(errors) => (
        <Field
          label="Type DELETE to confirm"
          name="confirm"
          autoComplete="off"
          error={errors.confirm}
        />
      )}
    </ActionForm>
  );
}
