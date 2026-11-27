# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Environment

- **Node >= 22.12 is required.** `.nvmrc` pins 22.18.0, and the machine uses nvm-windows. If `node -v` shows 16.x, run `nvm use 22.18.0` first. Vite 8, ESLint 10 and Tailwind v4 do not run on old Node.
- Windows machine. Use forward slashes in shell commands.

## Commands

Run everything from the repo root. This is an npm workspaces monorepo with a single root `package-lock.json`, so never run `npm install` inside a workspace folder.

```bash
npm run dev          # builds shared, then runs shared (tsc watch), server (:4000) and client (:5173) together
npm run build        # shared -> server -> client (order matters)
npm run typecheck    # builds shared first, then type-checks every workspace
npm run lint         # ESLint across the whole repo (lint:fix to autofix)
npm run format       # Prettier (format:check for CI)
```

- One workspace: `npm run <script> -w @ecommerce/server` (likewise `@ecommerce/client` or `@ecommerce/shared`).
- Add a dependency: `npm i <pkg> -w @ecommerce/<name>`, or `npm i -D <pkg>` at the root for repo-wide tooling.
- Add a shadcn component: `cd client && npx shadcn@latest add <component>`.
- There is no test runner configured yet.

## Architecture

Three workspaces, all ESM (`"type": "module"`):

- **`shared/` (`@ecommerce/shared`)**: Zod schemas and inferred types used by both client and server. Both consume the **compiled `dist/`** output (`exports` points there), not the source. A change to shared therefore needs `tsc` to rebuild before the others see it. `npm run dev` runs it in watch mode, and `build`/`typecheck` build it first. Re-export every module from `shared/src/index.ts`.
- **`server/` (`@ecommerce/server`)**: Express 5 with `pg` (raw SQL, no ORM), `cors`, `helmet` and `zod`. Module resolution is `nodenext`, so **relative imports need `.js` extensions**. Dev runs through `tsx watch`, and production runs `tsc` output from `dist/`. Env vars are loaded with Node's `--env-file-if-exists=.env` (no dotenv). Keys are listed in `server/.env.example`: `PORT`, `CLIENT_URL`, `DATABASE_URL`, `JWT_*`. Its tsconfig has a project reference to `../shared`.
- **`client/` (`@ecommerce/client`)**: React 19, Vite 8, Tailwind CSS v4 and shadcn/ui (`radix-nova` style, Lucide icons, Geist font).
  - Tailwind v4 has no `tailwind.config`. The theme and CSS variables live in `client/src/index.css`, via the `@tailwindcss/vite` plugin.
  - The `@/` alias maps to `client/src/` and is defined in both `vite.config.ts` and the tsconfigs. Configure shadcn paths in `components.json`.
  - `cn()` comes from the `cn` package (shadcn's replacement for clsx + tailwind-merge) and is re-exported from `@/lib/utils`.
  - In dev, Vite proxies `/api` to `http://localhost:4000`. Only `VITE_`-prefixed env vars reach the browser (see `client/.env.example`).

## Tooling notes

- **TypeScript is pinned to 6.0.x.** typescript-eslint supports only `<6.1`, so don't upgrade to TS 7. `baseUrl` is deprecated in TS 6: use `paths` without it.
- `tsconfig.base.json` holds the strict settings every workspace extends. They include `noUncheckedIndexedAccess`, `verbatimModuleSyntax` and `noUnusedLocals/Parameters`, so type-only imports must use `import type`. ESLint also enforces this through `consistent-type-imports`.
- One flat ESLint config lives at the root (`eslint.config.js`): Node globals for server/shared, React hooks and react-refresh rules for client. react-refresh is off for `client/src/components/ui/**`. `eslint-config-prettier` comes last.
- Prettier settings: single quotes, semicolons, trailing commas, 100-char lines, LF line endings, and Tailwind class sorting (which also covers classes inside `cn`/`cva` calls).
