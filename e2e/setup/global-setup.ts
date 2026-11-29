import { execSync } from 'node:child_process';
import path from 'node:path';

import { loadTestEnv } from './test-env.js';

/** Brings the test database schema up to date before any spec runs. Never touches dev or prod. */
export default function globalSetup(): void {
  const testEnv = loadTestEnv();
  execSync('npx prisma migrate deploy', {
    cwd: path.join(import.meta.dirname, '..', '..', 'server'),
    // DATABASE_URL from the environment wins over prisma.config.ts loading server/.env
    env: { ...process.env, ...testEnv },
    stdio: 'inherit',
  });
}
