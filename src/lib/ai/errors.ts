export type AiErrorCode =
  /** Every model failed or is out of quota. */
  | "ai_busy"
  /** This user has used today's share. */
  | "ai_user_quota"
  /** The app has used today's share of every suitable model. */
  | "ai_app_quota"
  /** The models answered, but never in a usable form. */
  | "ai_invalid"
  /** More than the models accept at once. */
  | "ai_too_large";

export class AiError extends Error {
  constructor(readonly code: AiErrorCode) {
    super(code);
    this.name = "AiError";
  }
}

/** What went wrong in one request, and so what to try next. */
export type Failure =
  | "retryable"
  /** Too many requests in this minute. */
  | "rate_limit"
  /** A wrong key or model name. */
  | "refused"
  /** The model cannot read what it was sent. */
  | "bad_input"
  | "too_large"
  | "daily_quota"
  | "invalid_output";

export class ModelError extends Error {
  constructor(
    readonly failure: Failure,
    message: string,
  ) {
    super(message);
    this.name = "ModelError";
  }
}
