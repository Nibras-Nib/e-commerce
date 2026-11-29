import { expect, test } from '@playwright/test';

import { newTestUser } from '../support/auth.js';

/** Signup and login share a limit of 10 requests per 15 minutes per IP (docs/security.md). */
const LOGIN_LIMIT = 10;

test('Edge cases: the 11th login attempt within 15 minutes returns 429 RATE_LIMITED', async ({
  request,
}) => {
  const { email } = newTestUser();

  for (let attempt = 1; attempt <= LOGIN_LIMIT; attempt += 1) {
    const response = await request.post('/api/v1/auth/login', {
      data: { email, password: 'wrong-password' },
    });
    expect(response.status(), `login attempt ${attempt} is not rate limited yet`).toBe(401);
  }

  const eleventh = await request.post('/api/v1/auth/login', {
    data: { email, password: 'wrong-password' },
  });
  expect(eleventh.status()).toBe(429);
  expect(await eleventh.json()).toMatchObject({ error: { code: 'RATE_LIMITED' } });
});
