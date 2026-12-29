# Owner setup

Never paste keys or passwords into the chat.

## 1. Supabase

1. Create two free projects: `easyprep-dev` and `easyprep-prod`. Save both
   database passwords in a password manager.
2. A project's **ref** is the `abc` in `https://abc.supabase.co`.

## 2. This computer

1. Run `npm ci`, then `npx playwright install chromium`.
2. Copy `.env.example` to `.env.local`.
3. Fill in the three Supabase values and `DEV_SUPABASE_PROJECT_REF`, all from
   **easyprep-dev**. Leave `AI_MODE=mock`.
4. Create the database objects in dev. The commands ask for a browser login and
   the **dev** database password:

   ```
   npx supabase login
   npx supabase link --project-ref <dev ref>
   npx supabase db push --remote
   ```

   Never link this computer to easyprep-prod. GitHub Actions updates production.

5. Run `npm run verify`. Stop `npm run dev` first: Next.js allows one
   development server per folder, and the styleguide tests start their own.

## 3. GitHub

1. Create an empty repository on your **personal** account.
2. In the repo, open Settings > Secrets and variables > Actions and add:

   | Secret                  | Value                                                                                        |
   | ----------------------- | -------------------------------------------------------------------------------------------- |
   | `SUPABASE_ACCESS_TOKEN` | A full account token (not a scoped one) from <https://supabase.com/dashboard/account/tokens> |
   | `PRODUCTION_PROJECT_ID` | The **easyprep-prod** ref                                                                    |

3. Commits must use the email of the GitHub account that owns the Vercel
   account, or Vercel Hobby refuses to deploy them. Check with
   `git config user.email`.
4. After adding the secrets, commit the project and push it:

   ```
   git remote add origin <repo URL>
   git push -u origin main
   ```

5. Open the Actions tab and wait for the first run to go green.
6. Never merge a pull request while CI is red: Vercel deploys `main` even when
   the tests fail, and the production database would then not be migrated. On a
   public repo, enforce this in Settings > Rules > Rulesets: target the default
   branch and require the `verify` status check. GitHub Free does not enforce
   it on private repos.

## 4. Vercel

1. Sign in with the same GitHub account, choose Add New > Project, and import the repo.
2. Under Environment Variables, add these. Set Preview and Production separately:

   | Variable                               | Preview           | Production         |
   | -------------------------------------- | ----------------- | ------------------ |
   | `NEXT_PUBLIC_SUPABASE_URL`             | from easyprep-dev | from easyprep-prod |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | from easyprep-dev | from easyprep-prod |
   | `SUPABASE_SECRET_KEY`                  | from easyprep-dev | from easyprep-prod |
   | `AI_MODE`                              | `mock`            | `mock` for now     |

3. Deploy, then open `/api/health` on the live link. It should say
   `"status":"ok"` once GitHub Actions has migrated production.

For real AI, see section 7.

## 5. Login (Phase 2)

Do steps 1 and 2 in **both** Supabase projects.

### Email and password

1. Authentication > Sign In / Providers > Email: keep it enabled, turn
   **Confirm email off**, set the minimum password length to 8, and save.
2. Authentication > URL Configuration:

   | Project       | Site URL                    | Redirect URLs                                                                  |
   | ------------- | --------------------------- | ------------------------------------------------------------------------------ |
   | easyprep-dev  | `http://localhost:3000`     | `http://localhost:3000/**` and `https://*-<your Vercel account>.vercel.app/**` |
   | easyprep-prod | the live address of the app | `<live address>/auth/callback**`                                               |

### Google (optional, not used now)

1. Open <https://console.cloud.google.com>, create a project and do **not** add billing.
2. Open **Google Auth Platform**. Fill in Branding (app name, your email). Under
   Audience choose **External**, then **Publish app**; otherwise only listed test
   users can log in. The basic email and profile scopes need no review.
3. Clients > Create client > **Web application**.
   - Authorized JavaScript origins: the live address and `http://localhost:3000`.
   - Authorized redirect URIs: the callback address that each Supabase project
     shows under Authentication > Sign In / Providers > Google. Add both.
4. In that Google screen of each Supabase project, turn Google on, paste the
   client ID and secret, and save. They go nowhere else: not in `.env.local`, not
   in Vercel.

The app shows "Continue with Google" within a few minutes, without a new deployment.

### Forgot password (optional)

It needs an email service. For example, Brevo has a free plan without a card:

1. Create an account, verify a sender address and create an SMTP key.
2. Supabase > Authentication > Emails > SMTP Settings: enter that host, port, user,
   key and sender.
3. Set `PASSWORD_RESET_EMAIL=on` in Vercel and redeploy. "Forgot password" then
   appears on the login page.

## 6. Demo users in easyprep-dev (optional)

Put a password of your choice in `.env.local` as `SEED_PASSWORD`, then run
`npm run seed`. It creates `teacher@easyprep.example` and
`student@easyprep.example` with one small class. Running it again resets them.

## 7. Real AI (Phase 3)

Until this is done, the app shows "Sample mode" and gives fixed example questions.

1. Google: open <https://aistudio.google.com/apikey> and create a key in a project
   **without billing**. Look up the daily limits of the two Gemini models at
   <https://aistudio.google.com/rate-limit> and compare them with
   `src/lib/ai/limits.ts` (400 requests a day for the main model).
2. Groq: create a key at <https://console.groq.com/keys>, and check
   <https://console.groq.com/settings/limits> (the app uses at most 80 a day).
3. On this computer, put them in `.env.local` as `GOOGLE_GENERATIVE_AI_API_KEY` and
   `GROQ_API_KEY`, and set `AI_MODE=live`. Tests always use mock answers.
4. In Vercel, add these for **Production**, then redeploy: both keys, `AI_MODE=live`,
   and the four `AI_MODEL_...` values from `.env.example`. Leave Preview on `mock`,
   so that it does not use the daily quota.
