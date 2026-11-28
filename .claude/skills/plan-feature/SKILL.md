---
name: plan-feature
description: Plan a new feature before any code is written. Enters Plan Mode, produces a short technical plan (server and client files to create or change, grounded in the project's docs/ files) ending with QA scenarios, waits for explicit approval, then saves the plan to plans/<current-branch>.md. Use whenever the user starts planning, scoping, designing or kicking off a new feature, endpoint, page, screen or admin tool ("let's add...", "I want to build...", "plan the...", "how should we implement...", "scope out..."), before writing any implementation code.
---

# Plan a feature

Run this at the start of every new feature. **No code is written until the user explicitly approves the plan.**

## 1. Enter Plan Mode

Call `EnterPlanMode` first (load it with `ToolSearch` `select:EnterPlanMode,ExitPlanMode` if needed). Stay read-only until approval: no edits, no file writes, no installs, no migrations.

## 2. Gather context

1. Run `git branch --show-current`. If it prints `main`, tell the user that `docs/git-conventions.md` forbids work on `main`, and suggest a `<type>/<feature>` branch name to create after approval.
2. Always read these docs:
   - `docs/architecture.md`: where code belongs, layers, naming.
   - `docs/database.md`: schema, queries, carts, orders, stock.
   - `docs/api.md`: endpoint conventions, response envelope, error codes.
3. Read the docs for the feature area (one or more):
   | Feature touches | Read |
   | --- | --- |
   | login, signup, sessions, guest cart cookie, current user | `docs/auth.md` |
   | admin screens or `/api/v1/admin/*` | `docs/admin.md` |
   | checkout, order or payment status, COD, SSLCommerz | `docs/payments.md` |
   | any screen or component | `docs/ui.md` |
   | new schemas, endpoints, error types, form errors | `docs/errors-and-validation.md` |
   | env vars, middleware, public endpoints, webhooks, user content | `docs/security.md` |
4. Look at the existing code the feature will touch (`shared/src`, `server/src`, `server/prisma/schema.prisma`, `client/src`) so the plan names real files and follows existing patterns.
5. If a requirement is unclear and it changes the plan, ask with `AskUserQuestion`. Otherwise pick the convention the docs give and say so in the plan.

## 3. Write the plan

Keep it short: a reviewer should read it in two minutes. Use this structure:

```markdown
# <Feature name>

**Branch:** <current branch>
**Docs referenced:** docs/architecture.md, docs/database.md, docs/api.md, <feature-area docs>

## Goal
One or two sentences on what the feature does and for whom (guest, customer, admin).

## Shared (`shared/`)
- `shared/src/<file>.ts`: create | change: <Zod schemas / types>. Re-export from `shared/src/index.ts`.

## Server (`server/`)
- `server/prisma/schema.prisma` + migration: <models, fields, constraints> (only if the schema changes)
- `server/src/routes/<file>.ts`: <METHOD /api/v1/... , access level, validate() schema>
- `server/src/controllers/...`, `server/src/services/...`: <what each does>

## Client (`client/`)
- `client/src/pages/...`, `client/src/features/...`: <screens, components, API calls>

## Notes
- Conventions the plan relies on, citing the doc (e.g. "money as cents, per docs/database.md").
- Risks, open questions, anything deliberately out of scope.

## QA Scenarios
1. **Happy path**: <what the user does> → <what should happen>.
2. **Auth boundary**: <guest or signed-out user does X> → <expected 401 / redirect / allowed>.
3. **Role boundary**: <customer tries an admin action, or the reverse> → <expected 403 / hidden UI>.
4. **Validation**: <invalid input> → <400 VALIDATION_ERROR with field details / inline form error>.
5. **Edge case**: <empty state, out of stock, concurrent update, etc.> → <expected result>.
```

Rules for the plan:
- Mark every file as **create** or **change**, with paths that match `docs/architecture.md`.
- Drop a section (shared, server or client) only if the feature truly doesn't touch it, and say "No changes".
- QA Scenarios: 3 to 6, one line each, concrete (real routes, roles and inputs). Cover the happy path, the auth boundary, the role boundary (customer vs admin), validation and edge cases. Merge or skip a category only if it can't apply, and say why.

## 4. Get explicit approval

Present the plan with `ExitPlanMode`. Only an explicit yes counts as approval. If the user asks for changes, revise the plan and present it again. Don't start coding on silence or vague replies.

## 5. Save the approved plan

Once the plan is approved, before writing any code:

1. Get the branch name with `git branch --show-current`. If the branch was created after approval, use the new branch.
2. Write the approved plan, exactly as approved, to `./plans/<current-branch>.md`. Branch names like `feat/cart-drawer` contain a slash, so the file goes to `plans/feat/cart-drawer.md`; create the subfolder.
3. If that file already exists, read it first and ask whether to overwrite it or add the new plan as a dated section.
4. Tell the user the path, then hand off to implementation.
