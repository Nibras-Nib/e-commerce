# Database setup (local PostgreSQL + pgAdmin + Prisma)

A step-by-step guide to connecting this project to a local PostgreSQL database for the first time. It uses pgAdmin to create the database and Prisma ORM 7 to connect from the server. For the data model, query rules and migration conventions, see [database.md](database.md).

**Where the project stands today:** `server/` has `pg` installed but no Prisma yet, no `server/prisma/` folder, no `server/src/lib/prisma.ts` and no `server/.env`. This guide adds all of them.

Run every `npm` command from the **repo root**. Prisma CLI commands (`npx prisma ...`) run from **`server/`**, because that's where `prisma.config.ts` lives.

---

## Step 1: Check prerequisites

1. PostgreSQL is installed and its Windows service is running. Open **Services** (`services.msc`) and look for `postgresql-x64-<version>` with status **Running**.
2. pgAdmin is open and connected to your local server. In the left tree, expand **Servers → PostgreSQL <version>** and enter the `postgres` superuser password you chose when installing.
3. Node is the right version:

   ```bash
   node -v          # must be >= 22.12
   nvm use 22.18.0  # if it shows 16.x
   ```

Note the **port** while you're here: in pgAdmin, right-click the server → **Properties → Connection**. It's usually `5432`.

---

## Step 2: Create a database user (login role) in pgAdmin

Don't let the app connect as `postgres`. Create its own role:

1. Right-click **Login/Group Roles → Create → Login/Group Role…**
2. **General** tab → **Name:** `ecommerce_app`
3. **Definition** tab → **Password:** choose a strong password and keep it for Step 4.
4. **Privileges** tab:
   - **Can login?** → **Yes**
   - **Create databases?** → **Yes** (`prisma migrate dev` creates and drops a temporary "shadow database" on every run, so it needs this)
   - **Superuser?** → **No**
5. Click **Save**.

Or run this in the **Query Tool** (right-click the server → **Query Tool**):

```sql
CREATE ROLE ecommerce_app WITH LOGIN CREATEDB PASSWORD 'your-strong-password';
```

> `CREATEDB` is for local development only. In production, run migrations as a privileged role and the app as a role without it (see [database.md](database.md) and [security.md](security.md)).

---

## Step 3: Create the database in pgAdmin

1. Right-click **Databases → Create → Database…**
2. **General** tab:
   - **Database:** `ecommerce`
   - **Owner:** `ecommerce_app`
3. Click **Save**.

Or in the Query Tool:

```sql
CREATE DATABASE ecommerce OWNER ecommerce_app;
```

Because `ecommerce_app` owns the database, it can create tables and the `citext` extension (a "trusted" extension since PostgreSQL 13) that the first migration needs. See "Constraints Prisma can't express" in [database.md](database.md).

---

## Step 4: Create `server/.env`

Copy the template:

```bash
cp server/.env.example server/.env
```

Edit `DATABASE_URL` in `server/.env` to match Steps 2 and 3:

```env
DATABASE_URL=postgresql://ecommerce_app:your-strong-password@localhost:5432/ecommerce
```

The format is `postgresql://USER:PASSWORD@HOST:PORT/DATABASE`.

- If the password contains special characters (`@ : / ? # % &`), **URL-encode** them. For example, `p@ss#1` becomes `p%40ss%231`.
- Replace `JWT_SECRET=change-me` with a long random string while you're here:

  ```bash
  node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
  ```

`server/.env` is gitignored. Never commit it.

---

## Step 5: Install Prisma

From the repo root:

```bash
npm i @prisma/client @prisma/adapter-pg -w @ecommerce/server
npm i -D prisma@^7.10.1 -w @ecommerce/server
```

- Pin the CLI to the same version as `@prisma/client`. Prisma's npm `latest` tag currently points at a Prisma 8 release candidate, so a plain `npm i -D prisma` installs a CLI that doesn't match the 7.x client.
- npm blocks the install scripts of `prisma` and `@prisma/engines` until you approve them (this repo only runs scripts listed under `allowScripts` in the root `package.json`). The `@prisma/engines` script downloads the engine that `prisma migrate` needs. Review and allow them with `npm approve-scripts --allow-scripts-pending`.
- `@prisma/adapter-pg` is the driver adapter Prisma 7 uses to talk to Postgres. It runs on top of the `pg` package, which the server already has.
- Never run `npm install` inside `server/`. The monorepo has a single root `package-lock.json`.

Check it worked:

```bash
cd server && npx prisma --version
```

---

## Step 6: Create `server/prisma.config.ts`

Prisma 7 reads its CLI settings (schema path, migrations, seed, database URL) from this file. **It does not load `.env` on its own.** This project doesn't use `dotenv`, so the config file uses Node's built-in `process.loadEnvFile()` instead.

Create `server/prisma.config.ts`:

```ts
import { defineConfig, env } from 'prisma/config';

// Prisma 7 does not read .env itself. Load it with Node's built-in loader (no dotenv).
try {
  process.loadEnvFile('.env');
} catch {
  // No .env file (CI, production): DATABASE_URL must already be in the environment.
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
```

---

## Step 7: Create `server/prisma/schema.prisma`

Start with just the generator and datasource:

```prisma
generator client {
  provider     = "prisma-client"
  output       = "../src/generated/prisma"
  moduleFormat = "esm"
}

datasource db {
  provider = "postgresql"
}
```

- `prisma-client` (without `-js`) is the Prisma 7 generator. It writes a TypeScript client into `server/src/generated/prisma`, and `output` is required.
- In Prisma 7 the `datasource` block has **no `url`**. The URL comes from `prisma.config.ts`.
- The models (`User`, `Product`, `Cart`, `Order`, …) come later from [database.md](database.md). Add them when you build the first feature that needs them.

The generated client is build output, so add this line to the root `.gitignore`:

```gitignore
server/src/generated/
```

> [database.md](database.md) still shows the older `prisma-client-js` generator and `url = env("DATABASE_URL")` in its examples. Use the Prisma 7 forms above, and update database.md when the schema is written.

---

## Step 8: Test the connection

From `server/`:

```bash
cd server
npx prisma migrate status
```

If the connection works, Prisma connects and reports that no migrations exist yet, or that the database schema is up to date. If it fails, see [Troubleshooting](#troubleshooting).

Then generate the client:

```bash
npx prisma generate
```

This creates `server/src/generated/prisma/`. Run it again after every schema change and every `migrate dev`. Prisma 7's `migrate dev` no longer runs `generate` for you.

---

## Step 9: Add the shared Prisma client (`server/src/lib/prisma.ts`)

All queries go through one cached client ([database.md](database.md)). Create `server/src/lib/prisma.ts`:

```ts
import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is not set. Copy server/.env.example to server/.env.');
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma: PrismaClient =
  globalForPrisma.prisma ?? new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
```

- The `.js` extension on the relative import is required (`nodenext` module resolution).
- At runtime the server already loads `server/.env` through `--env-file-if-exists=.env` in its `dev` and `start` scripts, so `process.env.DATABASE_URL` is set here without `dotenv`.

---

## Step 10: Run the first migration (when the first models exist)

Once you've added models to `schema.prisma` (from [database.md](database.md)):

```bash
cd server
npx prisma migrate dev --create-only --name init
```

Open the generated `server/prisma/migrations/<timestamp>_init/migration.sql` and add `CREATE EXTENSION IF NOT EXISTS citext;` at the top, along with the hand-written CHECK constraints and partial indexes from [database.md](database.md). Then apply it:

```bash
npx prisma migrate dev
```

Check the result in pgAdmin: right-click **ecommerce → Refresh**, then open **Schemas → public → Tables**. You should see your tables and a `_prisma_migrations` table.

Commit the `server/prisma/migrations/` folder. Never commit `.env` or `src/generated/`.

---

## Step 11: Browse the data (optional)

- **pgAdmin:** right-click a table → **View/Edit Data → All Rows**.
- **Prisma Studio:** `cd server && npx prisma studio` opens a browser UI for the same data.

---

## Troubleshooting

| Error                                                                  | Likely cause and fix                                                                                                                                                |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `P1001: Can't reach database server at localhost:5432` / `ECONNREFUSED` | The Postgres service isn't running, or the port is wrong. Start the service in `services.msc` and check the port in pgAdmin (server → Properties → Connection).      |
| `P1000: Authentication failed` / `password authentication failed`       | Wrong user or password in `DATABASE_URL`, or special characters that aren't URL-encoded. Try logging in as `ecommerce_app` in pgAdmin to confirm the password.        |
| `P1003: Database ecommerce does not exist`                              | Step 3 was skipped, or the database name in the URL has a typo.                                                                                                     |
| `P3014: Prisma Migrate could not create the shadow database`            | The role doesn't have **Create databases?** turned on. Edit the role in pgAdmin (Step 2), or run `ALTER ROLE ecommerce_app CREATEDB;`.                               |
| `Environment variable not found: DATABASE_URL`                          | `server/.env` is missing, or you ran `npx prisma` from the repo root instead of `server/`.                                                                          |
| `permission denied to create extension "citext"`                        | The database isn't owned by `ecommerce_app`, or PostgreSQL is older than 13. Run `CREATE EXTENSION citext;` once as `postgres` in the Query Tool on the `ecommerce` database. |
| `Cannot find module '../generated/prisma/client.js'`                    | Run `npx prisma generate` from `server/`.                                                                                                                           |
