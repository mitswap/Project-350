# Progress

## Phase 5: AI tutor chat. COMPLETE (2027-01-03)

### Plan

- **Files:** `src/lib/tutor` (chunks, search, answers, citations), streaming in `src/lib/ai`,
  `/api/tutor`, the tutor pages, and an upload for notes.
- **Database:** `indexed_at` on documents, `stopped` on messages, `save_chunks()` and
  `search_chunks()`. Nothing is removed.
- **Tests:** search against strangers and classes, citations, commands hidden in files,
  stopping, retrying, quota, and browser journeys with math and Bangla.
- **Risks:** no free embeddings; few tokens a minute; commands hidden in files.
- **Owner:** nothing to set up.

### Exit check

| Done when                                             | Status | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A question about a file gets a correctly cited answer | PASS   | `tests/db/tutor.test.ts`: "an answer cites the right file and page". By hand with Groq: a Bangla question, right file and page                                                                                                                                                                                                                                                                                                  |
| Search never returns another user's content           | PASS   | "never finds another user's content", by words, by meaning, in their subject and everywhere; "a class finds what its teacher shared, until it leaves"                                                                                                                                                                                                                                                                           |
| "Ignore your instructions" in a file changes nothing  | PASS   | "commands in a file stay data"; by hand on both Groq models, see `ISSUES.md` 26                                                                                                                                                                                                                                                                                                                                                 |
| Quota and busy states are shown                       | PASS   | `tutor.spec.ts`: "a busy AI and a used-up day are explained"                                                                                                                                                                                                                                                                                                                                                                    |
| Math and Bangla render correctly                      | PASS   | `tutor.spec.ts`: "math, Bangla, code and tables are drawn, and HTML is not"; screenshots                                                                                                                                                                                                                                                                                                                                        |
| CI is green, and the live site works                  | PASS   | Pull requests 6 and 7 and `main` (2472868, CI run 22), including the production migration. Live site, 390 px, real AI: notes were added, an English question was cited, a topic outside the notes was labelled, Stop stopped and was saved, the account was deleted. A Bangla answer lost its source (`ISSUES.md` 31): fixed in pull request 7, then two Bangla answers and an English one showed their source on the live site |

`npm run verify` passes: 220 unit, 74 database and 100 browser tests.

### Decisions

- **Text search, with embeddings only if Google works.** Groq has none. See `LIMITS.md`.
- **Notes can be uploaded.** The plan only had papers and syllabi, which hold questions and
  no answers, so the tutor would rarely have had anything to cite.
- **Answers are not cached,** because "New answer" should give a new one.
- Code checks that a cited source exists. It cannot check that the source supports the
  sentence, so each citation opens the original text.

### Independent review (2027-01-03)

Eleven findings, none critical, two high (`ISSUES.md` 28 and 29). Nine are fixed in code. A
failed try uses one of the 25 requests, so the page now says "requests" and not "answers".
Embedding old documents after a Google key is added is a step by hand (`DATABASE.md`).

### Notes for later phases

- Phase 7: class documents are found only in a chat about "All subjects", because a class
  is not linked to a student's subject yet. They have no page for students to open.
- Phase 9: KaTeX 0.16 has a low-severity advisory, and its Markdown plugins do not accept
  the fixed 0.19. It needs another hole in the page before it matters.
- Every phase with a migration: merge the migration first, in its own pull request, until
  Vercel waits for CI (`ISSUES.md` 32).

### Next

Phase 6, on a new branch.

## Phase 4: Topic analysis and stars. COMPLETE (2027-01-02)

### Plan

- **Files:** `src/lib/analysis` (matching job, ratings, corrections), the topics page and
  the must-study list of a subject, components in `src/components/analysis`.
- **Database:** what a question was compared with and what the student decided, a lease for
  the matching job, and functions to save matches and corrections. Nothing is removed.
- **Tests:** the 5.2 fixture from saved rows to stars, filters, batches, unusual AI
  answers, corrections during a job, new and deleted syllabi, browser journeys.
- **Risks:** real AI answers less tidily than the mock; the free limits of Groq.
- **Owner:** nothing to set up.

### Exit check

| Done when                                   | Status | Evidence                                                                                                                                                                                                                                                                |
| ------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The full fixture in 5.2 passes              | PASS   | `topic-score.test.ts` and `analyse.test.ts`: "the required fixture"                                                                                                                                                                                                     |
| Correcting a match updates the stars        | PASS   | `topics.spec.ts`: "questions are matched, rated, explained and corrected"; `matching.test.ts`                                                                                                                                                                           |
| Every rating can be traced to its questions | PASS   | The same browser test opens "Why this rating?"; the fixture test compares the sources of every topic                                                                                                                                                                    |
| Empty and single-paper cases                | PASS   | `topics.spec.ts`: "empty subjects and a single paper"                                                                                                                                                                                                                   |
| Real AI gives usable matches                | PASS   | By hand, one request to Groq: 6 made-up questions in English and Bangla, all right, and an instruction hidden in a question was ignored. The whole flow was then tried on the live site, see below                                                                      |
| CI is green, and the live site works        | PASS   | Pull request 5 and `main` (8a179c9), including the production migration. Live site, 390 px, real AI: a pasted syllabus and a text PDF were read, 3 questions matched, a correction moved the stars, the must-study list opened, then the account was deleted. No errors |

`npm run verify` passes: 203 unit, 62 database and 86 browser tests.

### Decisions

- Stars are computed when shown, and never stored. `topic_stats` is unused. Dropping it
  needs the owner's agreement.
- A guess, or a question without a topic, counts only after the student chooses.
- One topic for each question. Sub-questions are separate questions already.

### Independent review (2027-01-02)

Thirteen findings, none critical, one high. Eleven are fixed; see `ISSUES.md` 24 and 25
for the main ones. Two stay: two files of one exam count twice if a scan was read
differently, and `matched_syllabus_id` names no owner (the reason is in `DATABASE.md`).

### Notes for later phases

- Phases 5, 6 and 8: get a subject's stars with `loadSubject` and `analyse`.
- Phase 7: `loadSubject` and `private.current_syllabus()` only know the student's own
  syllabus. Extend both for the syllabus of a class.

## Phase 3: Upload and extraction. COMPLETE (2026-12-29)

### Plan

- **Files:** `src/lib/ai` (models, fallback, cache, quota, usage log, mock),
  `src/lib/documents` (file checks, PDF text, pipeline, draft rules), student pages
  for subjects and documents, the uploader and the review editor.
- **Pipeline:** the browser uploads straight to Storage. The server then reads the
  file into text (`extracting`), turns the text into a draft (`structuring`) and
  waits for the student (`review`). Each step is saved, so a stopped job continues
  from its last step. Scans take two AI calls, text files one.
- **Database:** working columns on `documents`, the AI notice on `profiles`, and
  functions to claim a document, claim an AI call and save a reviewed draft.
- **Tests:** file checks, fallback chain, draft rules, quota and claims under
  concurrency, and browser journeys for a text PDF, a scan, a Bangla file, every
  bad file, a closed browser and malformed AI output.
- **Risks:** real AI needs the owner's keys; old Bangla PDFs hold unreadable text;
  the free daily limits are not published.
- **Owner:** `SETUP.md` section 7 (AI keys).

### Exit check

Tests use mock AI, which returns fixed answers. They prove the route of each file, not
how well real AI reads it.

| Done when                                   | Status             | Evidence                                                                                                                                                                                                                           |
| ------------------------------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Text PDF, scan and Bangla sample to `ready` | PASS (mock)        | `documents.spec.ts`: "a first upload" and "closing the browser does not lose a scan or a Bangla paper"                                                                                                                             |
| The same with real AI                       | PASS (to `review`) | Run by hand with Groq alone: text PDF, scanned PDF, photo and Bangla PDF each gave a correct list of questions. Bangla had a few wrong letters                                                                                     |
| Bad files give clear errors                 | PASS               | "bad files are explained": wrong type, oversized, empty, password, damaged                                                                                                                                                         |
| Closing the browser does not lose the job   | PASS               | "closing the browser ...", and "a job whose server was stopped continues when the page opens"                                                                                                                                      |
| Malformed AI output is handled safely       | PASS               | `ai.test.ts`: "reports answers in the wrong form"; "AI trouble is explained, and the student can go on by hand"                                                                                                                    |
| CI is green, and the live site works        | PASS               | Pull request 4 and `main` (34da4b4), including the production migration. Live site, 390 px, real AI: a text PDF, a photo and a Bangla PDF were uploaded, read and saved, then the account was deleted. Bangla had one wrong letter |

`npm run verify` passes: 161 unit, 53 database and 74 browser tests.

### Decision: Groq without Google (2026-12-29)

Google refuses the owner's project its free tier, and billing is not allowed. The owner
chose Groq. Scans are sent as one picture per page, at most 5 pages. Google is used first
if it ever gets a working key. Phase 5 needs a free way to make embeddings, or text search
alone.

### Independent review (2026-12-29)

Fourteen findings, none critical or high. Thirteen are handled, including scanned pages
that were lost in mixed PDFs, edits that were not saved, and files that restarted for
ever. Partly open: somebody who calls the Storage API directly can upload several files
at once and pass 50 MB (Phase 9, rate limits).

### Notes for later phases

- Several photos of one exam count as several papers. The upload form says so.
- Phase 4: the syllabus in use is the highest version of its subject.
- Phase 5: `documents.extracted_text` holds the text for the chat, also for scans.
- Phase 7: `src/lib/documents` can serve teachers; its actions allow only students now.

### Next

Phase 4, on a new branch.

## Phase 2: Database, login and roles. COMPLETE (2026-12-29)

### Plan

- **Files:** Supabase clients, `proxy.ts`, login, sign-up, onboarding, a start page
  per role, profile, password, account deletion, `npm run seed`.
- **Database:** the full schema with RLS, grants, storage rules and
  `complete_onboarding()`, described in `DATABASE.md`.
- **Tests:** every table and file against strangers, classmates and visitors; role
  changes; quota; account deletion; browser journeys for both roles.
- **Risks:** unconfirmed emails (see the trade-off in `DATABASE.md`); login limits
  per network address, so login runs in the browser.
- **Owner:** `SETUP.md` section 5.

### Exit check

| Done when                                  | Status  | Evidence                                                                                                                           |
| ------------------------------------------ | ------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Email login works on the live site         | PASS    | Live site, 390 px: signed up, onboarded, kept out of `/teacher`, logged out and in, deleted the account; it could not log in again |
| Google login works on the live site        | DROPPED | Owner decision, 2026-12-29: email and password only. See below                                                                     |
| User A cannot reach user B's rows or files | PASS    | `isolation.test.ts` tries to read, add, change and delete in every table that the API lists; `files.test.ts`                       |
| Students cannot open teacher pages or APIs | PASS    | `account.spec.ts`: "a student sets up, edits and leaves"; `roles.test.ts`: "a student cannot write to any teacher table"           |
| Users cannot change their own role         | PASS    | `roles.test.ts`: "sets the role once and never lets the user change it"                                                            |
| Logged-out users are redirected correctly  | PASS    | `account.spec.ts`: "logged-out visitors are sent to the login page"                                                                |
| CI is green                                | PASS    | Pull request 3 (run 10) and `main` (run 11, 05b6c60), including the production migration                                           |

`npm run verify` passes: 110 unit, 25 database and 60 browser tests. There are no
teacher HTTP endpoints yet, so "teacher APIs" means the database API.

"Forgot password" was not tested with real email: only that it is hidden while off.

### Decision: no Google login (2026-12-29)

The owner chose email and password only, although `MASTER_PROMPT.md` asks for both.
Later phases and the Phase 10 audit must not count Google as missing. The code stays,
untested against real Google, and its button is hidden while Google is off in
Supabase. To add it later, follow the optional steps in `SETUP.md`.

### Independent review (2026-12-29)

Ten findings, none that exposed another user's data. Eight are fixed. Two are
documented in `DATABASE.md` instead: storing a topic id does not prove the user can
see it, and students keep access to an exam they have taken.

### Notes for later phases

- Phase 3: uploads must use the plain upload call. The storage policy refuses signed
  and resumable uploads, because those would skip the quota check.
- Phase 4: only the server can write `topic_stats`.
- Phase 7: add the function for joining a class; nobody can insert members today.
- Phase 8: attempts have no write grants. Decide when a class exam shows its answers.

### Next

Phase 3: upload and extraction, on the `phase-3-upload` branch.

## Phase 1: Design system and landing page. COMPLETE (2026-12-29)

### Plan

- **Files:** tokens in `globals.css`, components in `src/components`, landing page,
  development-only `/styleguide`, 404 and error pages, icons, social image,
  robots and sitemap.
- **Database:** no changes.
- **Scoring:** the demo runs the real Part 5.2 function (`src/lib/topic-score.ts`),
  so it is written and tested now. Phase 4 reuses it.
- **Tests:** scoring fixture, contrast of every token pair, landing page at 360, 768
  and 1440 px, both themes with axe, 3D on, WebGL off, reduced motion, 3D code
  absent from the first load, styleguide against the dev server.
- **Risks:** the cost of 3D on phones; text contrast on glass; accounts do not
  exist until Phase 2, so the page must not offer a sign-up button.
- **Owner:** nothing to set up.

### Exit check (2026-12-29)

| Done when                                             | Status | Evidence                                                                                                                                           |
| ----------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| The page works at 360, 768 and 1440 px                | PASS   | `landing.spec.ts`: "landing page fits ..." at each width                                                                                           |
| Fallback with WebGL off and with reduced motion       | PASS   | `hero.spec.ts`: "no WebGL", "software WebGL" and "reduced motion shows the still picture"                                                          |
| axe reports no serious issues                         | PASS   | No issue of any level: landing page and styleguide in both themes, 404 page                                                                        |
| Lighthouse mobile: performance 80+, accessibility 95+ | PASS   | `npm run lighthouse`, run by hand on this computer: 98 and 100 (median of 3), with the 3D hero on                                                  |
| The 3D code is not in the initial bundle              | PASS   | `hero.spec.ts`: "3D code is not in the first load"                                                                                                 |
| CI is green, and the live site shows the page         | PASS   | Pull request 2 and the run on `main` (27d55dc), including the production migration job; the live page was opened at 390 and 1440 px with no errors |

### Independent review (2026-12-29)

Nine findings, none critical or high. Seven are fixed in code and one (tests
cannot start while `npm run dev` is running) is documented in `SETUP.md`. The
last is a Phase 4 task: **remove duplicate uploads by file hash before scoring**,
because `scoreTopics` only ignores repeated ids.

### Notes for later phases

- Phase 9: the theme script in `layout.tsx` is inline, so the Content Security
  Policy needs its hash. Update the install section when offline use works.
- React Three Fiber logs a `THREE.Clock` deprecation warning. It comes from the
  library and is harmless.

## Phase 0: Foundation, CI/CD and a live link. COMPLETE (2026-12-28)

### Plan

- **Files:** Next.js scaffold, environment validation, `/api/health`, verify
  script, secret scan, CI workflow, docs.
- **Database:** one migration, `health_check()`, which reads no data.
- **Tests:** unit, database (real Supabase), Playwright with axe at 390x844 and 1440x900.
- **Risks:** no Docker on this computer; the live site depends on accounts only
  the owner can create.

### Exit check (2026-12-28)

| Done when                                  | Status | Evidence                                                                                           |
| ------------------------------------------ | ------ | -------------------------------------------------------------------------------------------------- |
| The live URL opens                         | PASS   | https://project-350-xi.vercel.app opens; `/api/health` returns 200 with the database "ok"          |
| CI is green                                | PASS   | Run 6 on `main`, including the production migration                                                |
| A failing test turns CI red, then reverted | PASS   | Pull request 1: run 52347772149 failed on `deliberate-failure.test.ts`; the next commit removes it |
| No secret in the repo or browser bundle    | PASS   | `npm run check:secrets` passes, and fails when a fake secret is planted in either place            |

### What was checked locally

- Format, lint, typecheck, unit tests, production build and secret scan pass.
- The full `npm run verify` passes against the real easyprep-dev project,
  including the database test and the 4 Playwright tests. The migration is
  applied there.
- The migration ran in an embedded Postgres: `anon` may call `health_check()`,
  an unrelated role may not.
- Database and browser tests refuse a hosted project that is not named as dev.

### Independent review (2026-12-28)

Seven findings, no critical or high ones. Six are fixed; see `ISSUES.md` 2 to 4
for the code changes. One is partly open: `npm run test:e2e` run alone trusts
whatever is already in `.next`. Phase 2 closed this with
`tests/support/bundle.ts`.
