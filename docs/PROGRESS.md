# Progress

## Phase 0: Foundation, CI/CD and a live link. INCOMPLETE, waiting on the owner

### Plan

- **Files:** Next.js scaffold, environment validation, `/api/health`, verify
  script, secret scan, CI workflow, docs.
- **Database:** one migration, `health_check()`, which reads no data.
- **Tests:** unit, database (real Supabase), Playwright with axe at 390x844 and 1440x900.
- **Risks:** no Docker on this computer; the live site depends on accounts only
  the owner can create.

### Exit check (2026-12-28)

| Done when                                  | Status  | Evidence                                                                                |
| ------------------------------------------ | ------- | --------------------------------------------------------------------------------------- |
| The live URL opens                         | BLOCKED | Needs the Supabase, GitHub and Vercel steps in `SETUP.md`                               |
| CI is green                                | BLOCKED | Workflow written but has never run; needs the GitHub repo                               |
| A failing test turns CI red, then reverted | BLOCKED | Needs the GitHub repo                                                                   |
| No secret in the repo or browser bundle    | PASS    | `npm run check:secrets` passes, and fails when a fake secret is planted in either place |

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

### Next

1. Owner adds the three GitHub secrets (`SETUP.md`, section 3).
2. Push `main` with the owner's approval; CI then migrates production.
3. Owner imports the repo into Vercel (`SETUP.md`, section 4).
4. In a pull request, prove that a failing test turns CI red, revert it, merge with the owner's
   approval, and check `/api/health` on the live site.

Phase 1 starts only after every row above is PASS.
