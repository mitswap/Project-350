import { z } from "zod";

const required = (hint: string) =>
  z.string({ error: `is missing. ${hint}` }).min(1, `is empty. ${hint}`);

const DASHBOARD = "Supabase dashboard > Project Settings > API Keys";

const envSchema = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: required(
      "Copy the Project URL from the Supabase dashboard.",
    ).pipe(z.url("must be a full URL such as https://abc.supabase.co")),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: required(
      `Copy the publishable key from ${DASHBOARD}.`,
    ).refine((key) => !key.startsWith("sb_secret_"), {
      error:
        "contains a SECRET key, which would be exposed to every visitor. Use the publishable key.",
    }),
    SUPABASE_SECRET_KEY: required(`Copy the secret key from ${DASHBOARD}.`),
    AI_MODE: z.enum(["mock", "live"], {
      error: 'must be "mock" or "live". Use "mock" unless testing real AI.',
    }),
    /** "on" once Supabase can send email. See docs/SETUP.md. */
    PASSWORD_RESET_EMAIL: z
      .enum(["on", "off", ""], { error: 'must be "on" or "off".' })
      .optional(),
    GOOGLE_GENERATIVE_AI_API_KEY: z.string().optional(),
    GROQ_API_KEY: z.string().optional(),
    AI_MODEL_MAIN: z.string().optional(),
    AI_MODEL_QUALITY: z.string().optional(),
    AI_MODEL_EMBED: z.string().optional(),
    AI_MODEL_FALLBACK: z.string().optional(),
    AI_MODEL_VISION: z.string().optional(),
    /** Set by Vercel itself. Used for absolute links; see site-url.ts. */
    VERCEL_PROJECT_PRODUCTION_URL: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    if (env.AI_MODE !== "live") return;
    const neededForLive = [
      "GROQ_API_KEY",
      "AI_MODEL_FALLBACK",
      "AI_MODEL_VISION",
      // Google is optional: its free tier is not open to every project.
      ...(env.GOOGLE_GENERATIVE_AI_API_KEY
        ? (["AI_MODEL_MAIN", "AI_MODEL_QUALITY", "AI_MODEL_EMBED"] as const)
        : []),
    ] as const;
    for (const name of neededForLive) {
      if (!env[name]) {
        ctx.addIssue({
          code: "custom",
          path: [name],
          message: "is required when AI_MODE=live. See .env.example.",
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Validates variables and names every problem at once. Never prints values. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;

  const problems = result.error.issues.map(
    (issue) => `  - ${issue.path.join(".")} ${issue.message}`,
  );
  throw new Error(
    [
      "EasyPrep cannot start because of environment variables:",
      ...problems,
      "On your computer, set them in .env.local (copy .env.example). On Vercel, use Settings > Environment Variables, then redeploy.",
    ].join("\n"),
  );
}
