import { expect, test } from '@playwright/test';

test('Auth boundary: signed-out GET /api/v1/auth/me returns 401 UNAUTHENTICATED and the header shows "Sign in"', async ({
  page,
  request,
}) => {
  const me = await request.get('/api/v1/auth/me');
  expect(me.status()).toBe(401);
  expect(await me.json()).toMatchObject({ success: false, error: { code: 'UNAUTHENTICATED' } });

  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Account menu for/ })).toHaveCount(0);
});
