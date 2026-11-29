---
name: write-tests
description: Write the Jest unit tests for a feature, following docs/testing.md. Reads testing.md first, works out what the feature added (plan in plans/<current-branch>.md and the branch diff), then writes *.test.ts files next to the pure functions, services and Zod schemas they cover, using live Jest/ts-jest docs through Context7. Tests only, with no running them, no QA and no commits. Use whenever the user asks to write, add or create tests or unit tests for a feature, branch, file or change ("write tests for this", "add tests for the cart feature", "now the tests", "cover this with unit tests", "test the auth service"), or right after create-feature hands off.
---

# Write unit tests for a feature

This skill writes the Jest unit tests for a feature. **It writes tests only.** It does not run them, does not run QA or the `run-qa-suite` skill, does not write Playwright specs, and does not commit, push or open a PR.

## 1. Read testing.md first

Read `docs/testing.md` before anything else. It defines what gets unit tested, where test files live, how they are named, how mocking works and the independence rule. Everything below follows it; where this skill and the doc disagree, the doc wins.

Also read `docs/coding-standards.md`, because test files follow the same rules (no `any`, no `@ts-ignore`, `import type`, typed function declarations, async/await).

## 2. Work out what the feature added

1. Run `git branch --show-current`. If there is a plan at `plans/<current-branch>.md`, read it for the files and rules the feature introduced.
2. Run `git diff main...HEAD --stat` and `git status` to see the code the feature actually changed, including uncommitted work.
3. If the user named a specific file or area, limit the work to that.
4. From those files, list the **testable units** as `testing.md` defines them:
   - pure functions (money/cents math, formatting, status-transition rules, `lib/` helpers)
   - services in `server/src/services/`
   - Zod schemas in `shared/src/`
5. Skip what `testing.md` says not to unit test: controllers, routes, Prisma itself and React components.
6. Read each unit and the code it calls, so the tests check real behavior, error classes and error codes, not guesses.

If the feature has no testable units, say so and stop.

## 3. Pull live library docs (Context7)

Follow the **Live Docs (Context7)** rule in `CLAUDE.md`. Before writing tests, resolve Jest and ts-jest in Context7 and fetch the docs for what you're about to use (ESM module mocking, `jest.unstable_mockModule`, `@jest/globals`, matchers for async errors). Match the versions in `package.json` if they're installed. If Context7 has no entry, say so before writing that code.

## 4. Write the tests

For each testable unit, create `<file>.test.ts` **next to the file it tests** (`auth-service.ts` → `auth-service.test.ts`). If a test file already exists, add to it instead of replacing it.

What to cover:

- **Schemas**: valid input parses; each invalid case fails on the expected field path; boundaries (min/max length, phone and email format, empty strings, unknown keys).
- **Services**: the happy path, every business rule, and every thrown `AppError` with its code. Mock the model layer (`server/src/models/`) and other module boundaries such as `lib/jwt.ts`; never touch a real database.
- **Pure functions**: normal cases, edge cases (zero, negative, rounding, empty input) and invalid input.

How to write them:

- `describe` named after the unit, each `it` naming the behavior in plain words.
- **Every test is independent**: it builds its own input and mocks in `beforeEach` or in the test, with no mutable `describe`-level state, no reliance on order, and mocks reset between tests. Each test must pass on its own.
- Use unique values for emails, phones and slugs where uniqueness matters.
- Relative imports keep their `.js` extension; shared code comes from `@ecommerce/shared`.
- Don't mock the unit under test or Zod.

Rules:

- Don't change source code to make it easier to test. If a unit can't be tested without a change (a hidden dependency, logic stuck in a controller), leave it and report it.
- Import test APIs from `@jest/globals` (there are no Jest globals), and mock ESM modules with `jest.unstable_mockModule` before a dynamic `await import()`, as `testing.md` shows.
- Don't install packages, and don't add or edit `jest.config.js` or the tsconfigs. If a test seems to need a config change, report it instead.
- Don't write Playwright `*.spec.ts` files.
- Don't run the tests, the app, typecheck-driven fix loops or QA.
- Don't `git add`, commit, push or open a PR.

## 5. Stop and hand back

Report in 2 to 3 lines: which test files were added or extended and what they cover, plus anything left untested and why (or that the Jest runner still needs setting up). Then stop. Don't suggest or start running tests, QA or a commit unless the user asks.
