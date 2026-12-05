import { describe, expect, it, jest } from '@jest/globals';

import type * as EnvModule from './env.js';

const STRONG_SECRET = 'k3J9xQ2mV7pL5wR8tY1uZ4aB6cD0eF2gH5iJ8kL1mN4o';

function validVars(): Record<string, string> {
  return {
    CLIENT_URL: 'http://localhost:5173',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/jewelt_test',
    JWT_SECRET: STRONG_SECRET,
    CLOUDINARY_CLOUD_NAME: 'test-cloud',
    CLOUDINARY_API_KEY: 'test-key',
    CLOUDINARY_API_SECRET: 'test-secret',
  };
}

/**
 * Imports a fresh copy of env.ts with exactly `vars` as process.env, then puts the real
 * process.env back, so no test sees another test's variables.
 */
async function importEnv(vars: Record<string, string>): Promise<typeof EnvModule> {
  const originalEnv = process.env;
  process.env = { ...vars };
  try {
    let loaded: typeof EnvModule | undefined;
    await jest.isolateModulesAsync(async () => {
      loaded = await import('./env.js');
    });
    if (!loaded) throw new Error('env.js did not load');
    return loaded;
  } finally {
    process.env = originalEnv;
  }
}

describe('env', () => {
  it('loads a valid configuration and applies the defaults', async () => {
    const { env } = await importEnv(validVars());

    expect(env).toEqual({
      NODE_ENV: 'development',
      PORT: 4000,
      CLIENT_URL: ['http://localhost:5173'],
      DATABASE_URL: validVars().DATABASE_URL,
      JWT_SECRET: STRONG_SECRET,
      JWT_EXPIRES_IN: '7d',
      CLOUDINARY_CLOUD_NAME: 'test-cloud',
      CLOUDINARY_API_KEY: 'test-key',
      CLOUDINARY_API_SECRET: 'test-secret',
      CLOUDINARY_ROOT_FOLDER: 'JEWELT',
    });
  });

  it('coerces PORT to a number', async () => {
    const { env } = await importEnv({ ...validVars(), PORT: '8080' });
    expect(env.PORT).toBe(8080);
  });

  it('splits CLIENT_URL on commas, trimming spaces and dropping empty entries', async () => {
    const { env } = await importEnv({
      ...validVars(),
      CLIENT_URL: ' http://localhost:5173 , https://jewelt.shop,, ',
    });
    expect(env.CLIENT_URL).toEqual(['http://localhost:5173', 'https://jewelt.shop']);
  });

  it.each(['CLIENT_URL', 'DATABASE_URL', 'JWT_SECRET'])(
    'refuses to start when %s is missing',
    async (key) => {
      const vars = validVars();
      delete vars[key];

      await expect(importEnv(vars)).rejects.toThrow(
        new RegExp(`Invalid server configuration[\\s\\S]*${key}`),
      );
    },
  );

  it('rejects a JWT_SECRET shorter than 32 characters', async () => {
    await expect(importEnv({ ...validVars(), JWT_SECRET: 'a'.repeat(31) })).rejects.toThrow(
      'JWT_SECRET must be at least 32 characters',
    );
  });

  it('rejects the placeholder JWT_SECRET', async () => {
    await expect(importEnv({ ...validVars(), JWT_SECRET: 'change-me' })).rejects.toThrow(
      /JWT_SECRET/,
    );
  });

  it.each(['7 days', '1w', '1.5h', 'd'])('rejects the JWT_EXPIRES_IN value %p', async (value) => {
    await expect(importEnv({ ...validVars(), JWT_EXPIRES_IN: value })).rejects.toThrow(
      'JWT_EXPIRES_IN must look like 15m, 12h or 7d',
    );
  });

  it('rejects an unknown NODE_ENV', async () => {
    await expect(importEnv({ ...validVars(), NODE_ENV: 'staging' })).rejects.toThrow(/NODE_ENV/);
  });

  it('rejects a PORT that is not a positive integer', async () => {
    await expect(importEnv({ ...validVars(), PORT: 'abc' })).rejects.toThrow(/PORT/);
    await expect(importEnv({ ...validVars(), PORT: '-1' })).rejects.toThrow(/PORT/);
  });
});

describe('durationToMs', () => {
  it.each([
    ['30s', 30_000],
    ['15m', 15 * 60_000],
    ['12h', 12 * 3_600_000],
    ['7d', 7 * 86_400_000],
    ['0s', 0],
  ])('converts %p to %i ms', async (duration, expectedMs) => {
    const { durationToMs } = await importEnv(validVars());
    expect(durationToMs(duration)).toBe(expectedMs);
  });

  it.each(['', '7', 'd', '7w', '1.5h', '-1d', ' 7d'])('throws for %p', async (duration) => {
    const { durationToMs } = await importEnv(validVars());
    expect(() => durationToMs(duration)).toThrow(`Invalid duration: ${duration}`);
  });
});
