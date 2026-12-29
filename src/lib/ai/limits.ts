/**
 * Requests per day. Google does not publish its free limits, so these stay under
 * the reported ones (docs/LIMITS.md). A retry counts as another request.
 */
export const USER_DAILY = { reading: 40 } as const;
export type Feature = keyof typeof USER_DAILY;

/** For the whole app. One person can use a tenth of it, or half of the backup. */
export const MAIN_MODEL_DAILY = 400;
export const FALLBACK_MODEL_DAILY = 80;
