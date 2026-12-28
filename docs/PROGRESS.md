# Progress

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

### Next

Phase 2: database, login and roles, on the `phase-2-auth` branch.

### Notes for later phases

- Phase 2: update the "accounts are not open yet" lines on the landing page
  (hero, FAQ, and the test for them if one is added).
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
whatever is already in `.next`. No browser code uses Supabase yet, so add a
check on the built bundle in Phase 2, when it does.
