# Free-tier limits

Checked against official pages on 2026-12-28.

## Confirmed

| Limit                                                                                                                    | Source                                                            |
| ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Vercel function request and response bodies: 4.5 MB (streamed responses are exempt)                                      | [Functions limits](https://vercel.com/docs/functions/limitations) |
| Vercel Hobby function duration: 300 s                                                                                    | same                                                              |
| Vercel Hobby: personal or non-commercial use only                                                                        | [Terms, section 4](https://vercel.com/legal/terms)                |
| Vercel Hobby: no private repos owned by a GitHub organization, and the commit author must own the Hobby team             | [Git docs](https://vercel.com/docs/git)                           |
| Vercel Hobby per month: 100 GB transfer, 1M function calls, 4 CPU-hours                                                  | [Hobby plan](https://vercel.com/docs/plans/hobby)                 |
| Supabase Free: 500 MB database, 1 GB storage, 5 GB egress, 50 MB per file, 2 active projects                             | [Pricing](https://supabase.com/pricing)                           |
| Supabase Free pauses after 1 week without activity                                                                       | same                                                              |
| Supabase built-in email: 2 per hour, only to project team members                                                        | [SMTP docs](https://supabase.com/docs/guides/auth/auth-smtp)      |
| Supabase legacy `anon` and `service_role` keys are deprecated in early 2027, so we use publishable and secret keys       | [API keys](https://supabase.com/docs/guides/api/api-keys)         |
| Gemini: users of the API must be 18+; unpaid prompts improve Google products and may be read by people; no personal data | [Terms](https://aistudio.google.com/docs/terms)                   |
| Gemini limits apply per project, not per key, and daily limits reset at midnight Pacific time                            | [Rate limits](https://aistudio.google.com/docs/rate-limits)       |
| Groq limits apply per organization                                                                                       | [Rate limits](https://console.groq.com/docs/rate-limits)          |

## Models

| Variable            | Model                   | Free tier                                                          | Shutdown date  |
| ------------------- | ----------------------- | ------------------------------------------------------------------ | -------------- |
| `AI_MODEL_MAIN`     | `gemini-3.5-flash-lite` | Listed as free; read from an automated summary of the pricing page | None announced |
| `AI_MODEL_QUALITY`  | `gemini-3.8-flash`      | Confirmed free                                                     | None announced |
| `AI_MODEL_EMBED`    | `gemini-embedding-2`    | Listed as free; read from an automated summary of the pricing page | None announced |
| `AI_MODEL_FALLBACK` | `openai/gpt-oss-120b`   | Listed by Groq at 100 requests/day; plan not confirmed (see below) | None listed    |

`AI_MODEL_VISION` is `qwen/qwen3.8-27b` on Groq. Its replies on 2026-12-29 allowed 100
requests a day and 8000 tokens a minute. One page needs about 2100 tokens, so about three
pages fit in a minute; the app waits 30 seconds once and then continues.

Google refused our project the same day: "The Gemini API free tier is not available for
this project". The app therefore runs on Groq alone, with room for about 90 readings of
each kind a day. Groq had no embedding model in its list, which matters for Phase 5.

Matching questions to topics uses `AI_MODEL_FALLBACK` too: one request for up to 25
questions, and at most 20 requests a day for each user. So one user can take up to 40 of the
about 90 requests a day of that model (20 readings, 20 matchings).

The tutor sends about 1000 to 5000 tokens for each question and allows 1500 for the answer,
so Groq accepts one to three questions a minute for each model, for the whole app. It tries
`AI_MODEL_FALLBACK` first and then `AI_MODEL_VISION`, and then says that AI is busy. Each
user has 25 requests a day. The tutor stops using a model after 60 requests in a day, so that
30 are left for reading and matching papers.

Embeddings need Google, which has no free tier for this project, so production searches by
words only. The code for embeddings is tested with mock vectors, never with real ones. A
question in one language does not find a file in another, unless the subject is small (up to
6 chunks, which are all sent).

## NOT VERIFIED: needs the owner's accounts

- **Gemini requests per day.** Google no longer publishes free-tier numbers for
  these models; they appear only at <https://aistudio.google.com/rate-limit>.
  The brief's figures (about 500/day for Flash-Lite, 20/day for Flash) are
  unconfirmed. Record the real numbers here before Phase 3.
- **Groq free-plan numbers.** The page we could read lists `openai/gpt-oss-120b` at
  10 requests/minute, 100 requests/day, 8K tokens/minute and 200K tokens/day, but
  its text describes the Developer plan. Check <https://console.groq.com/settings/limits>.
