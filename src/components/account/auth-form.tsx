"use client";

import { useState, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { authErrorMessage } from "@/lib/auth/messages";
import { browserClient } from "@/lib/supabase/browser";

const MIN_PASSWORD = 8;
type Result = { kind: "error" | "success"; text: string };

const callbackUrl = (next: string) =>
  `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

/** A full page load, so nothing from an earlier user stays in memory. */
const open = (path: string) => window.location.assign(path);

/**
 * Login happens in the browser, not in a server action: Supabase limits
 * attempts per network address, and all users would share the server's.
 */
function useAuthTask() {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<Result>();
  return {
    pending,
    result,
    /** `task` returns what to show, or nothing if the page is about to change. */
    async run(task: () => Promise<Result | void>) {
      setPending(true);
      setResult(undefined);
      let outcome: Result | void;
      try {
        outcome = await task();
      } catch {
        outcome = { kind: "error", text: authErrorMessage({}) };
      }
      if (!outcome) return;
      setResult(outcome);
      setPending(false);
    },
  };
}

const failed = (error: { code?: string; status?: number }): Result => ({
  kind: "error",
  text: authErrorMessage(error),
});

const read = (form: HTMLFormElement, name: string) =>
  String(new FormData(form).get(name) ?? "");

function AuthTaskForm({
  submit,
  pendingText,
  onSubmit,
  children,
}: {
  submit: string;
  pendingText: string;
  onSubmit: (form: HTMLFormElement) => Promise<Result | void>;
  children: React.ReactNode;
}) {
  const { pending, result, run } = useAuthTask();
  return (
    // "post" keeps the password out of the address if scripts have not loaded.
    <form
      method="post"
      className="flex flex-col gap-5"
      onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = event.currentTarget;
        void run(() => onSubmit(form));
      }}
    >
      {children}
      {result && <Message kind={result.kind}>{result.text}</Message>}
      <Button type="submit" disabled={pending}>
        {pending ? pendingText : submit}
      </Button>
    </form>
  );
}

const EmailField = () => (
  <Field
    label="Email"
    name="email"
    type="email"
    autoComplete="email"
    required
  />
);

const NewPasswordField = ({ label }: { label: string }) => (
  <Field
    label={label}
    name="password"
    type="password"
    autoComplete="new-password"
    minLength={MIN_PASSWORD}
    required
    hint={`At least ${MIN_PASSWORD} characters.`}
  />
);

export function LoginForm({ next }: { next: string }) {
  return (
    <AuthTaskForm
      submit="Log in"
      pendingText="Logging in…"
      onSubmit={async (form) => {
        const { error } = await browserClient().auth.signInWithPassword({
          email: read(form, "email"),
          password: read(form, "password"),
        });
        if (error) return failed(error);
        open(next);
      }}
    >
      <EmailField />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
    </AuthTaskForm>
  );
}

export function SignupForm() {
  return (
    <AuthTaskForm
      submit="Create account"
      pendingText="Creating your account…"
      onSubmit={async (form) => {
        const { data, error } = await browserClient().auth.signUp({
          email: read(form, "email"),
          password: read(form, "password"),
          options: { emailRedirectTo: callbackUrl("/onboarding") },
        });
        if (error) return failed(error);
        if (data.session) return open("/onboarding");
        return {
          kind: "success",
          text: "Almost done. Open the link in the email we sent you, in this browser.",
        };
      }}
    >
      <EmailField />
      <NewPasswordField label="Password" />
    </AuthTaskForm>
  );
}

export function ForgotPasswordForm() {
  return (
    <AuthTaskForm
      submit="Send the link"
      pendingText="Sending…"
      onSubmit={async (form) => {
        const { error } = await browserClient().auth.resetPasswordForEmail(
          read(form, "email"),
          { redirectTo: callbackUrl("/profile/password") },
        );
        if (error) return failed(error);
        return {
          kind: "success",
          text: "If this email has an account, a link is on its way. Open it in this browser.",
        };
      }}
    >
      <EmailField />
    </AuthTaskForm>
  );
}

export function NewPasswordForm() {
  return (
    <AuthTaskForm
      submit="Save password"
      pendingText="Saving…"
      onSubmit={async (form) => {
        const { error } = await browserClient().auth.updateUser({
          password: read(form, "password"),
        });
        if (error) return failed(error);
        form.reset();
        return { kind: "success", text: "Your new password is saved." };
      }}
    >
      <NewPasswordField label="New password" />
    </AuthTaskForm>
  );
}

export function GoogleButton({ next }: { next: string }) {
  const { pending, result, run } = useAuthTask();
  return (
    <>
      <Button
        variant="glass"
        disabled={pending}
        onClick={() =>
          run(async () => {
            const { error } = await browserClient().auth.signInWithOAuth({
              provider: "google",
              options: { redirectTo: callbackUrl(next) },
            });
            if (error) return failed(error);
          })
        }
      >
        {pending ? "Opening Google…" : "Continue with Google"}
      </Button>
      {result && <Message kind={result.kind}>{result.text}</Message>}
    </>
  );
}
