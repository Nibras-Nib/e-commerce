import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';

const SERVER_DIR = path.join(import.meta.dirname, '..', '..', 'server');
const TEST_ENV_FILE = path.join(SERVER_DIR, '.env.test');
const DEV_ENV_FILE = path.join(SERVER_DIR, '.env');

export const TEST_API_PORT = 4100;
export const TEST_CLIENT_PORT = 5174;

function readEnvFile(file: string): Record<string, string> {
  const parsed = parseEnv(readFileSync(file, 'utf8'));
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (value !== undefined) values[key] = value;
  }
  return values;
}

function databaseName(url: string): string {
  return decodeURIComponent(new URL(url).pathname.replace(/^\//, ''));
}

/**
 * Reads server/.env.test and refuses to continue unless it points at a separate test database
 * (name ends in `_test` and differs from server/.env). E2E must never touch dev or prod.
 */
export function loadTestEnv(): Record<string, string> {
  if (!existsSync(TEST_ENV_FILE)) {
    throw new Error(
      'server/.env.test is missing. Copy server/.env.test.example and point DATABASE_URL at a *_test database.',
    );
  }

  const testEnv = readEnvFile(TEST_ENV_FILE);
  const testUrl = testEnv.DATABASE_URL;
  if (!testUrl) throw new Error('server/.env.test has no DATABASE_URL.');

  const testDb = databaseName(testUrl);
  if (!testDb.endsWith('_test')) {
    throw new Error(`Refusing to run E2E: database "${testDb}" does not end in "_test".`);
  }

  const devUrl = existsSync(DEV_ENV_FILE) ? readEnvFile(DEV_ENV_FILE).DATABASE_URL : undefined;
  if (devUrl && databaseName(devUrl) === testDb) {
    throw new Error(`Refusing to run E2E: "${testDb}" is the same database as server/.env.`);
  }

  return {
    ...testEnv,
    NODE_ENV: 'test',
    PORT: String(TEST_API_PORT),
    CLIENT_URL: `http://localhost:${TEST_CLIENT_PORT}`,
  };
}
