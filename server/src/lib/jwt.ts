import { jwtVerify, SignJWT } from 'jose';

import { env } from '../config/env.js';

const ALGORITHM = 'HS256';
const secret = new TextEncoder().encode(env.JWT_SECRET);

export type AuthTokenPayload = { sub: string; ver: number };

/** Signs the auth token. It carries only the user id and token version: no role, no PII. */
export async function signAuthToken(payload: AuthTokenPayload): Promise<string> {
  return new SignJWT({ ver: payload.ver })
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(env.JWT_EXPIRES_IN)
    .sign(secret);
}

/** Verifies signature, algorithm (pinned to HS256) and expiry. Returns null for any invalid token. */
export async function verifyAuthToken(token: string): Promise<AuthTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: [ALGORITHM] });
    if (typeof payload.sub !== 'string' || typeof payload.ver !== 'number') return null;
    return { sub: payload.sub, ver: payload.ver };
  } catch {
    // Expired, tampered or malformed tokens are all treated as "not signed in".
    return null;
  }
}
