---
name: run-qa-suite
description: Write and run the Playwright end-to-end suite for a feature, following docs/testing.md. Reads the QA Scenarios in plans/<current-branch>.md, writes committed *.spec.ts files under e2e/ for each scenario, runs them against the separate test database (never dev or prod), then reports every scenario as pass or fail with a one-line note. Never fixes app code and never commits; on failures it stops and waits for the user to decide the fix. Use whenever the user asks to run QA, test end to end or check the feature in the browser ("run QA", "run the QA suite", "QA this feature", "run e2e", "run the end-to-end tests", "check the QA scenarios", "does it pass QA?"), or right after write-tests hands off.
---

# Run the QA suite for a feature

This skill turns the plan's QA scenarios into Playwright Test specs and runs them. **It writes specs and runs them, nothing else.** It does not fix application code, does not write Jest unit tests, and does not `git add`, commit, push or open a PR.

## 1. Read testing.md first

Read `docs/testing.md` before anything else. It defines where specs live (`e2e/`, grouped by area), naming (`*.spec.ts`), the root `playwright.config.ts`, locator style, the test database rules and the independence rule. Where this skill and the doc disagree, the doc wins.

Also read `docs/coding-standards.md` (specs follow the same TypeScript rules) and the feature-area docs the plan lists under **Docs referenced**, so specs assert the real status codes, error codes and messages (`docs/api.md`, `docs/auth.md`, `docs/errors-and-validation.md`, `docs/ui.md`).

## 2. Load the QA scenarios

1. Run `git branch --show-current` and read `plans/<current-branch>.md` (a branch like `feat/cart-drawer` maps to `plans/feat/cart-drawer.md`).
2. Collect every scenario under each **QA Scenarios** heading in the file. If the file holds several plans, keep each scenario labelled with the plan section it came from.
3. If there is no plan file or no QA Scenarios section, stop and tell the user. Don't invent scenarios.
4. Sort each scenario into one of:
   - **E2E**: reachable through the browser or the public API (`page` or Playwright's `request` fixture).
   - **Not E2E-testable**: only observable inside the database (CHECK constraints, cascade rules, raw column values) or needing something the app can't do yet. Don't write a spec for these; list them as **SKIPPED** in the report with the reason.

## 3. Check the setup

Verify each of these before writing or running anything:

1. **Playwright is installed** (`@playwright/test` in the root `package.json`) and `playwright.config.ts` exists at the project root.
2. **The test database is configured**: `server/.env.test` exists and its `DATABASE_URL` points at a database whose name ends in `_test` (`e2e/setup/test-env.ts` enforces this). If the first run fails because that database does not exist (Prisma `P1003`), stop and ask the user to create it; never create it yourself.
3. **The config targets the test database**: `webServer` starts the API on :4100 with the values from `server/.env.test` and the client on :5174, never the dev servers on 4000 / 5173.

If any of these is missing, stop and tell the user exactly what is missing. Offer to do the one-time setup, but **do it only after the user says yes**. Never create a database, write `.env.test` or point anything at a database yourself without that approval. Doing that setup is the only time this skill installs packages or edits config.

**Safety rule:** if a `DATABASE_URL` you are about to use does not end in `_test`, or matches the one in `server/.env`, stop immediately. Never run migrations, seeds or specs against the dev or prod database.

## 4. Pull live library docs (Context7)

Follow the **Live Docs (Context7)** rule in `CLAUDE.md`. Before writing specs, resolve Playwright in Context7 and fetch the docs for what you're about to use (fixtures, `request` API testing, locators, `webServer`, `storageState`, web-first assertions). Match the version in `package.json`. If Context7 has no entry, say so before writing that code.

## 5. Write the specs

For each E2E scenario:

- Put it in `e2e/<area>/<topic>.spec.ts` (`e2e/auth/signup.spec.ts`). If a spec file for that area already exists, add to it instead of replacing it.
- One `test()` per scenario, titled with the scenario's name from the plan (`'Role boundary: signup with role ADMIN is saved as CUSTOMER'`), so the report maps back one-to-one.
- Assert what the scenario says: UI text, status codes, error codes and field errors, using values from the docs and the code, not guesses.
- **Every test is independent**: it creates its own users and data with unique values (random suffix on emails, phones and slugs), uses its own browser context, and never relies on another test's data or order. Sign in through the API in a fixture when login is setup, not the subject of the test.
- Use role- and label-based locators (`getByRole`, `getByLabel`, `getByText`), never CSS classes.
- Scenarios that involve rate limits (e.g. "11th login in 15 min → 429") must not starve other tests: isolate them (their own unique email, or `test.describe.configure({ mode: 'serial' })` in their own file).

Rules:

- Don't change application code (client, server, shared, Prisma schema), even when a failure's cause looks obvious.
- Don't write Jest `*.test.ts` files.
- Don't weaken an assertion to make a test pass. If a spec itself has a clear mistake (a typo in a locator, a wrong URL), you may fix it once without changing what it asserts, and you must mention it in the report.

## 6. Run the suite

1. Make sure shared is built (`npm run build -w @ecommerce/shared`) and the Prisma client is generated.
2. Migrations are applied to the test database by Playwright's global setup (`e2e/setup/global-setup.ts`) at the start of every run. Don't run migrations yourself.
3. Run the feature's specs with `npm run test:e2e -- e2e/<area>`, letting `webServer` start the app against the test database. Run the whole suite only if the user asked for everything.
4. Don't use retries to hide failures. A test that only passes on retry is reported as **FLAKY**, not pass.
5. Stop any server you started once the run is over.

## 7. Report and hand back

Report every scenario from the plan, in plan order, one line each:

```
PASS     Happy path: signup sets the cookie and shows the name in the header
FAIL     Edge cases: duplicate email in different case returned 500, expected 409 EMAIL_TAKEN
FLAKY    Auth boundary: passed only on retry (header rendered before /me resolved)
SKIPPED  Guest cart CHECK constraint: database-only, not reachable end to end
```

Then add the spec files written or extended, and the path to the HTML report or trace for any failure (`npm run test:e2e:report`).

- **All passed**: hand back.
- **Any failure**: stop. For each failure, give the likely cause in one or two lines (file and line if you found it), and wait for the user to decide the fix. Don't fix it, re-run it in a loop or commit.
