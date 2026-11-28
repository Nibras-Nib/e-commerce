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
