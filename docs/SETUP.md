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

The AI keys are not needed until Phase 3.
