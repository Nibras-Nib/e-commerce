import { randomUUID } from 'node:crypto';

import { describe, expect, it, jest } from '@jest/globals';
import { decodeJwt, SignJWT } from 'jose';

const TEST_SECRET = 'test-secret-that-is-long-enough-for-every-hmac-algorithm-0123456789';

jest.unstable_mockModule('../config/env.js', () => ({
  env: { JWT_SECRET: TEST_SECRET, JWT_EXPIRES_IN: '7d' },
  durationToMs: jest.fn(),
}));

const { signAuthToken, verifyAuthToken } = await import('./jwt.js');

const SEVEN_DAYS_S = 7 * 24 * 60 * 60;

function encode(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

describe('signAuthToken', () => {
  it('produces a token that verifyAuthToken accepts', async () => {
    const payload = { sub: randomUUID(), ver: 3 };
    const token = await signAuthToken(payload);

    await expect(verifyAuthToken(token)).resolves.toEqual(payload);
  });

  it('carries only the subject, token version and timestamps: no role and no PII', async () => {
    const token = await signAuthToken({ sub: randomUUID(), ver: 0 });

    expect(Object.keys(decodeJwt(token)).sort()).toEqual(['exp', 'iat', 'sub', 'ver']);
  });

  it('expires after JWT_EXPIRES_IN', async () => {
    const claims = decodeJwt(await signAuthToken({ sub: randomUUID(), ver: 0 }));

    expect(claims.exp).toBeDefined();
    expect(claims.iat).toBeDefined();
    expect((claims.exp ?? 0) - (claims.iat ?? 0)).toBe(SEVEN_DAYS_S);
  });
});

describe('verifyAuthToken', () => {
  it('returns null for a token with a tampered signature', async () => {
    const token = await signAuthToken({ sub: randomUUID(), ver: 0 });
    const tampered = `${token.slice(0, -2)}${token.endsWith('AA') ? 'BB' : 'AA'}`;

    await expect(verifyAuthToken(tampered)).resolves.toBeNull();
  });

  it('returns null for a token with a tampered payload', async () => {
    const [header, , signature] = (await signAuthToken({ sub: randomUUID(), ver: 0 })).split('.');
    const forgedPayload = Buffer.from(JSON.stringify({ sub: randomUUID(), ver: 0 })).toString(
      'base64url',
    );

    await expect(verifyAuthToken(`${header}.${forgedPayload}.${signature}`)).resolves.toBeNull();
  });

  it('returns null for a token signed with another secret', async () => {
    const token = await new SignJWT({ ver: 0 })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(randomUUID())
      .setExpirationTime('1h')
      .sign(encode(`${TEST_SECRET}-other`));

    await expect(verifyAuthToken(token)).resolves.toBeNull();
  });

  it('returns null for an expired token', async () => {
    const nowS = Math.floor(Date.now() / 1000);
    const token = await new SignJWT({ ver: 0 })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(randomUUID())
      .setIssuedAt(nowS - 120)
      .setExpirationTime(nowS - 60)
      .sign(encode(TEST_SECRET));

    await expect(verifyAuthToken(token)).resolves.toBeNull();
  });

  it('returns null for a token signed with a different algorithm, even with the right secret', async () => {
    const token = await new SignJWT({ ver: 0 })
      .setProtectedHeader({ alg: 'HS512' })
      .setSubject(randomUUID())
      .setExpirationTime('1h')
      .sign(encode(TEST_SECRET));

    await expect(verifyAuthToken(token)).resolves.toBeNull();
  });

  it('returns null for an unsigned (alg: none) token', async () => {
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({ sub: randomUUID(), ver: 0, exp: Math.floor(Date.now() / 1000) + 3600 }),
    ).toString('base64url');

    await expect(verifyAuthToken(`${header}.${payload}.`)).resolves.toBeNull();
  });

  it('returns null when the token version is missing', async () => {
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(randomUUID())
      .setExpirationTime('1h')
      .sign(encode(TEST_SECRET));

    await expect(verifyAuthToken(token)).resolves.toBeNull();
  });

  it('returns null when the token version is not a number', async () => {
    const token = await new SignJWT({ ver: '1' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(randomUUID())
      .setExpirationTime('1h')
      .sign(encode(TEST_SECRET));

    await expect(verifyAuthToken(token)).resolves.toBeNull();
  });

  it('returns null when the subject is missing', async () => {
    const token = await new SignJWT({ ver: 0 })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime('1h')
      .sign(encode(TEST_SECRET));

    await expect(verifyAuthToken(token)).resolves.toBeNull();
  });

  it.each(['', 'not-a-jwt', 'a.b.c'])('returns null for the malformed token %p', async (token) => {
    await expect(verifyAuthToken(token)).resolves.toBeNull();
  });
});
