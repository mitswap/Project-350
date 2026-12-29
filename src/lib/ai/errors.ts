export type AiErrorCode =
  /** Every model failed or is out of quota. */
  | "ai_busy"
  /** This user has used today's share. */
  | "ai_user_quota"
  /** The app has used today's share of every suitable model. */
  | "ai_app_quota"
  /** The models answered, but never in a usable form. */
  | "ai_invalid";

export class AiError extends Error {
  constructor(readonly code: AiErrorCode) {
    super(code);
    this.name = "AiError";
  }
}

/** What went wrong in one request, and so what to try next. */
export type Failure =
  "retryable" | "refused" | "daily_quota" | "invalid_output";

export class ModelError extends Error {
  constructor(
    readonly failure: Failure,
    message: string,
  ) {
    super(message);
    this.name = "ModelError";
  }
}
