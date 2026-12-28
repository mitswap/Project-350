/** Supabase Auth error codes, in words a user can act on. */
const ERRORS: Record<string, string> = {
  invalid_credentials: "The email or password is not correct.",
  user_already_exists:
    "An account with this email already exists. Log in instead.",
  email_exists: "An account with this email already exists. Log in instead.",
  email_address_invalid: "This email address is not accepted.",
  email_not_confirmed:
    "Confirm your email first, with the link that was sent to you.",
  weak_password: "This password is too easy to guess. Choose a longer one.",
  same_password: "This is already your password. Choose a new one.",
  signup_disabled: "New accounts are closed at the moment.",
  over_request_rate_limit: "Too many attempts. Wait a few minutes, then retry.",
  over_email_send_rate_limit:
    "Too many emails were sent. Wait an hour, then retry.",
};

export function authErrorMessage(error: { code?: string; status?: number }) {
  return (
    ERRORS[error.code ?? ""] ??
    (error.status
      ? "That did not work. Please try again."
      : "The login service could not be reached. Check your connection and try again.")
  );
}

/** Shown on the login page. The address holds only the key, never the text. */
const NOTICES: Record<string, { kind: "error" | "success"; text: string }> = {
  "signed-out": { kind: "success", text: "You are logged out." },
  deleted: {
    kind: "success",
    text: "Your account, its data and its files are deleted.",
  },
  "google-again": {
    kind: "success",
    text: "Google is now linked to your account. To keep it safe, your old password was removed and every device was logged out. Continue with Google once more.",
  },
  cancelled: { kind: "error", text: "The login was cancelled." },
  failed: {
    kind: "error",
    text: "The login link or Google login did not work. Please try again.",
  },
};

export const loginNotice = (key: unknown) =>
  typeof key === "string" && Object.hasOwn(NOTICES, key)
    ? NOTICES[key]
    : undefined;
