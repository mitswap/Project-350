/**
 * Requests per day, a little under the free limits (docs/LIMITS.md). A retry
 * counts as another request.
 */
export const USER_DAILY = {
  reading: 20,
  matching: 20,
  tutor: 25,
  embedding: 100,
} as const;
export type Feature = keyof typeof USER_DAILY;

/** For the whole app, for each model. One person can use at most a part of it. */
export const GOOGLE_MODEL_DAILY = 400;
export const GROQ_MODEL_DAILY = 90;
/** The tutor leaves the rest of a model's day to reading and matching papers. */
export const GROQ_MODEL_DAILY_TUTOR = 60;
