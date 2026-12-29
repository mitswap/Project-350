import { z } from "zod";

export const LANGUAGES = { en: "English", bn: "বাংলা (Bangla)" } as const;

const profileFields = {
  name: z
    .string({ error: "Enter your name." })
    .trim()
    .min(1, "Enter your name.")
    .max(80, "Use 80 characters or fewer."),
  language: z.enum(["en", "bn"], { error: "Choose a language." }),
  timezone: z
    .string({ error: "Choose a timezone." })
    .refine(isTimezone, "Choose a timezone from the list."),
};

export const profileSchema = z.object(profileFields);

export const onboardingSchema = z.object({
  ...profileFields,
  // Read from the device, so the user could not correct it here.
  timezone: profileFields.timezone.catch("UTC"),
  role: z.enum(["student", "teacher"], {
    error: "Choose student or teacher.",
  }),
  adult: z.literal("yes", {
    error: "EasyPrep is only for people aged 18 or over.",
  }),
});

function isTimezone(value: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export type FormState = {
  status: "idle" | "error" | "success";
  message?: string;
  /** The first problem of each field. */
  fields?: Record<string, string>;
};

/** Reads a form, or returns the state that shows what is wrong with it. */
export function readForm<T>(
  schema: z.ZodType<T>,
  form: FormData,
): { data: T } | { state: FormState } {
  const result = schema.safeParse(Object.fromEntries(form));
  if (result.success) return { data: result.data };
  const fields: Record<string, string> = {};
  for (const { path, message } of result.error.issues) {
    fields[String(path[0])] ??= message;
  }
  return {
    state: { status: "error", message: "Check the marked fields.", fields },
  };
}
