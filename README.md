# e-commerce

PERN monorepo in TypeScript, using npm workspaces.

| Workspace | Stack                                           |
| --------- | ----------------------------------------------- |
| `client/` | React 19, Vite, Tailwind CSS v4, shadcn/ui      |
| `server/` | Express 5, Node, PostgreSQL (`pg`)              |
| `shared/` | Types and Zod schemas used by client and server |

## Setup

```bash
nvm use 22.18.0                         # Node >= 22.12 required
npm install
cp server/.env.example server/.env      # then fill in DATABASE_URL etc.
cp client/.env.example client/.env
npm run dev                             # shared (watch) + server :4000 + client :5173
```

## Scripts (run from the root)

- `npm run dev`: runs all workspaces in watch mode
- `npm run build`: builds shared, then server, then client
- `npm run typecheck`: type-checks every workspace
- `npm run lint` / `lint:fix`: ESLint (flat config at the root)
- `npm run format` / `format:check`: Prettier

Add shadcn components with `cd client && npx shadcn@latest add <component>`.
