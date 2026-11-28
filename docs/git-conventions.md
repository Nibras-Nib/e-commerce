# JEWELT.shop Git Conventions

## Branches

- **`main` is always deployable.** Nothing is committed or pushed to it directly. Every change reaches `main` through a pull request.
- **One branch per feature or fix**, created from the latest `main`.
- Branch names are **`<type>/<short-feature-name>`**, in lowercase kebab-case, using the same types as commits:

| Example                   | For                                   |
| ------------------------- | ------------------------------------- |
| `feat/product-catalog`    | A new feature                         |
| `fix/cart-total`          | A bug fix                             |
| `docs/api-reference`      | Documentation only                    |
| `refactor/order-service`  | Restructuring without behavior change |
| `test/checkout-flow`      | Adding or fixing tests                |
| `chore/claude-code-setup` | Tooling, config, dependencies         |

- Keep a branch focused on one thing. If unrelated work comes up, start another branch.
- Keep branches short-lived. Rebase on `main` (`git fetch && git rebase origin/main`) to pick up changes rather than merging `main` into the branch.
- Delete the branch after its PR is merged.

## Commits

Commits follow **[Conventional Commits](https://www.conventionalcommits.org/)**:

```
<type>(<optional scope>): <subject>

<optional body>

<optional footer>
```

### Types

| Type       | Use for                                                          |
| ---------- | ---------------------------------------------------------------- |
| `feat`     | A new feature or user-visible capability                         |
| `fix`      | A bug fix                                                        |
| `docs`     | Documentation only (`docs/`, `README.md`, `CLAUDE.md`, comments) |
| `refactor` | Code change that neither fixes a bug nor adds a feature          |
| `test`     | Adding or changing tests                                         |
| `chore`    | Tooling, build, config, dependencies, CI, formatting             |

These six are the only allowed types. Adding another means updating this doc first.

### Scope

Optional. When used, it names the part of the repo, in parentheses: `client`, `server`, `shared`, `db` (Prisma schema and migrations), `docs`. Leave the scope out entirely rather than writing empty parentheses: `feat: …`, not `feat(): …`.

### Subject

- **Imperative mood**, as if completing "This commit will …": `add`, `fix`, `remove`, not `added`, `fixes`, `removing`.
- Lowercase first letter, no period at the end.
- Short: aim for 50 characters, never over 72.
- Say what changed, not how you felt about it ("fix cart total rounding", not "finally fixed it").

```
feat(client): add product grid to catalog page
fix(server): restore stock when an order is cancelled
docs: add payments guide
refactor(server): move order status rules into order service
test(server): cover stock check in checkout transaction
chore: pin typescript to 6.0.x
```

### Body and footer

- Use a body (after a blank line) when the _why_ isn't obvious from the subject. Wrap at 72 characters.
- A breaking change (e.g. an API response shape change) adds `!` after the type and a `BREAKING CHANGE:` footer explaining what breaks and how to migrate: `feat(server)!: return prices in cents`.
- Reference issues in the footer when there is one: `Closes #42`.
- Commits made with Claude Code end with its `Co-Authored-By` trailer.

### Commit hygiene

- Each commit should build, and pass lint and type-check where practical. Run `npm run typecheck` and `npm run lint` before pushing.
- One logical change per commit. Don't mix a refactor with a feature.
- Never commit `.env` files, secrets, build output or `node_modules` ([security.md](security.md)). `.gitignore` covers these; double-check `git status` before committing.
- Schema changes include their migration in the same commit ([database.md](database.md)).
- New docs in `docs/` are added to Project Docs in `CLAUDE.md` in the same change.

## Pull requests

Every feature or fix is merged into `main` through a pull request.

### Opening a PR

- **Title** is a Conventional Commit line (`feat(client): add cart drawer`), because it becomes the commit message on `main` when squash-merged.
- **Description** covers: what changed and why, how it was tested, screenshots for UI changes, and any follow-up work or open questions. Note new env vars, migrations or breaking API changes explicitly.
- Keep PRs small enough to review in one sitting. Split large features into a series of PRs.
- Open a draft PR early if you want feedback before it's finished.

### Before merge

- **A human review and approval is required before merging.** No PR is merged by its author without it, and an AI assistant never approves or merges a PR on its own.
- Type-check, lint and format checks pass (`npm run typecheck`, `npm run lint`, `npm run format:check`). Tests too, once a test runner exists.
- The branch is up to date with `main` (rebase if needed) and has no merge conflicts.
- Review comments are resolved, either by a change or by an agreed reply.

### Merging

- **Squash and merge.** Each PR lands on `main` as **one commit** whose message is the PR's Conventional Commit title, so `main`'s history reads as a clean list of features and fixes.
- No merge commits on `main` and no force-pushes to `main`.
- During review, it's fine to add fixup commits to the PR branch; they disappear in the squash. Force-pushing to your own PR branch after a rebase is fine, ideally with `--force-with-lease`.
- Delete the branch after merging.

## Enforcement

Conventions are only as strong as their enforcement. Planned, not yet set up:

- **GitHub branch protection on `main`**: require a pull request, at least one approving review, passing status checks, and an up-to-date branch; block force-pushes and deletion. **TBD.**
- **CI** that runs type-check, lint and format check on every PR. **TBD.**
- **Commit message linting** (e.g. commitlint with the Conventional Commits config, via a git hook). **TBD.**

Until these exist, the rules above are enforced by reviewers.

## Not yet decided

- Role of the existing local `development` branch (an integration branch between feature branches and `main`, or unused). Until decided, feature PRs target `main`.
- Branch protection, CI and commit linting setup.
- Release tagging and versioning (e.g. tags on `main`, changelog generation from commit types).
