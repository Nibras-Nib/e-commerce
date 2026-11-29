import { randomUUID } from 'node:crypto';

import { expect } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';

export type TestUser = { name: string; email: string; password: string };

/** A fresh user per test, so parallel tests never collide on the unique email. */
export function newTestUser(overrides: Partial<TestUser> = {}): TestUser {
  const id = randomUUID().slice(0, 8);
  return {
    name: `QA Tester ${id}`,
    email: `qa-${randomUUID()}@example.com`,
    password: `pw-${randomUUID()}`,
    ...overrides,
  };
}

/** Creates the user through the API (setup, not the subject of the test). */
export async function signupViaApi(request: APIRequestContext, user: TestUser): Promise<void> {
  const response = await request.post('/api/v1/auth/signup', { data: user });
  expect(response.status(), 'test setup: signup via API').toBe(201);
}
