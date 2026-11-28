---
name: create-feature
description: Build a feature from its approved plan. Reads the plan in plans/<current-branch>.md, the relevant docs/ files and live library docs through Context7, then writes the code across shared, server and client, following project conventions. Code only, with no tests, QA or commits. Use whenever the user starts building or implementing a feature whose plan has been approved ("plan approved, build it", "go ahead and implement", "start building", "let's code this", "implement the plan"), or right after plan-feature hands off.
---

# Build an approved feature

This skill turns an approved plan into code. **It writes code only.** It does not write tests, run QA, commit, push or open a PR. The user triggers `write-tests` and `run-qa-suite` separately when they are ready.

## 1. Load the approved plan

1. Run `git branch --show-current` and read `plans/<current-branch>.md` (a branch like `feat/cart-drawer` maps to `plans/feat/cart-drawer.md`).
2. If there is no plan file, or the plan in the conversation was never explicitly approved, stop and tell the user to run `plan-feature` first. Don't build from an unapproved plan.
3. If the current branch is `main`, stop. `docs/git-conventions.md` forbids work on `main`, so ask the user to switch to the feature branch.

## 2. Read the docs

1. Read every doc the plan lists under **Docs referenced**. Always include `docs/architecture.md` and `docs/coding-standards.md`.
2. Add any feature-area doc the plan missed but the work clearly touches:
   | Work touches | Read |
   | --- | --- |
   | schema, queries, carts, orders, stock | `docs/database.md` |
   | endpoints, response shapes, error codes | `docs/api.md` |
   | login, cookies, current user, middleware | `docs/auth.md` |
   | admin screens or `/api/v1/admin/*` | `docs/admin.md` |
   | order or payment status, checkout | `docs/payments.md` |
   | screens and components | `docs/ui.md` |
   | schemas, validation, error classes | `docs/errors-and-validation.md` |
   | env vars, public endpoints, user content | `docs/security.md` |

## 3. Pull live library docs (Context7)

Follow the **Live Docs (Context7)** rule in `CLAUDE.md`. Before writing code that uses a library (Express, Prisma, React, Zod, Vite, Tailwind, shadcn/ui and others), resolve it in Context7 and fetch the docs for the specific API you're about to use. Match the version in the relevant `package.json`. If Context7 has no entry for a library, say so before writing that code.

## 4. Build

Work in dependency order:

1. **Shared**: Zod schemas and types in `shared/src/`, re-exported from `shared/src/index.ts`. Rebuild with `npm run build -w @ecommerce/shared` so server and client see the changes.
2. **Database**: Prisma schema changes and a migration in `server/prisma/`, following `docs/database.md` (hand-written CHECK constraints, partial indexes, money as cents). Ask the user before running a migration against their database.
3. **Server**: routes → controllers → services, with `validate()`, `requireAuth`/`requireAdmin` and the response envelope from `docs/api.md`. Relative imports need `.js` extensions.
4. **Client**: API calls, feature components, pages and routes, composing shadcn/ui primitives per `docs/ui.md`. Use the `@/` alias.

Rules while building:
- Stick to the plan. If the plan turns out to be wrong or incomplete (a missing file, a conflict with the docs), stop and tell the user what changed and why before going further. Don't quietly expand scope.
- Follow `docs/coding-standards.md`: no `any`, `import type` for types, typed function declarations, async/await, real `Error` subclasses.
- Add dependencies only from the repo root: `npm i <pkg> -w @ecommerce/<name>`.
- Don't create test files, test runners or QA scripts, and don't run the app to try it out.
- Don't `git add`, commit, push or open a PR.

## 5. Make sure it compiles

Run `npm run typecheck` and `npm run lint`, and fix any errors in the code you wrote. This is a build check, not QA: don't go further than that.

## 6. Stop and hand back

Report in 2 to 3 lines: what was built (main files and endpoints or screens), any deviation from the plan, and anything the user must do (such as running a migration). Then stop. Don't suggest or start tests, QA or a commit unless the user asks.
