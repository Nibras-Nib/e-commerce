import { expect, test } from '@playwright/test';

import { newTestUser, signupViaApi } from '../support/auth.js';

test.describe('Signup, login and the account menu', () => {
  test('Happy path: guest signs up, gets the auth cookie, sees their name in the header and is saved as CUSTOMER', async ({
    page,
    context,
  }) => {
    const user = newTestUser();

    await page.goto('/signup');
    await page.getByLabel('Name').fill(user.name);
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill(user.password);

    const signupResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/v1/auth/signup') && response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Create account' }).click();
    expect((await signupResponse).status()).toBe(201);

    const authCookie = (await context.cookies()).find((cookie) => cookie.name === 'auth_token');
    expect(authCookie, 'auth_token cookie is set').toBeDefined();
    expect(authCookie?.httpOnly).toBe(true);
    expect(authCookie?.sameSite).toBe('Lax');
    expect(authCookie?.path).toBe('/api');

    await expect(
      page.getByRole('button', { name: new RegExp(`Account menu for ${user.name}`) }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Sign in' })).toHaveCount(0);

    // "Saved as CUSTOMER": read back through the session the browser now holds.
    const me = await page.request.get('/api/v1/auth/me');
    expect(me.status()).toBe(200);
    expect(await me.json()).toMatchObject({
      success: true,
      data: { email: user.email, name: user.name, role: 'CUSTOMER' },
    });
  });

  test('Role boundary: signup body with "role":"ADMIN" is stripped and the user is saved as CUSTOMER', async ({
    request,
  }) => {
    const user = newTestUser();

    const signup = await request.post('/api/v1/auth/signup', {
      data: { ...user, role: 'ADMIN' },
    });
    expect(signup.status()).toBe(201);
    expect(await signup.json()).toMatchObject({ success: true, data: { role: 'CUSTOMER' } });

    const me = await request.get('/api/v1/auth/me');
    expect(await me.json()).toMatchObject({ success: true, data: { role: 'CUSTOMER' } });
  });

  test('Validation: password "short" or a bad email shows inline field errors on the form', async ({
    page,
  }) => {
    await page.goto('/signup');
    await page.getByLabel('Name').fill('QA Tester');
    await page.getByLabel('Email').fill('not-an-email');
    await page.getByLabel('Password').fill('short');
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByText('Enter a valid email')).toBeVisible();
    await expect(page.getByText('Use at least 8 characters')).toBeVisible();
    await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('Password')).toHaveAttribute('aria-invalid', 'true');
    await expect(page).toHaveURL(/\/signup$/);
  });

  test('Validation: the API rejects password "short" and a bad email with 400 VALIDATION_ERROR and per-field details', async ({
    request,
  }) => {
    const response = await request.post('/api/v1/auth/signup', {
      data: { name: 'QA Tester', email: 'not-an-email', password: 'short' },
    });

    expect(response.status()).toBe(400);
    expect(await response.json()).toMatchObject({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        details: expect.arrayContaining([
          expect.objectContaining({ path: 'email' }),
          expect.objectContaining({ path: 'password' }),
        ]),
      },
    });
  });

  test('Edge cases: same email in a different case returns 409 EMAIL_TAKEN, shown on the email field', async ({
    page,
    request,
  }) => {
    const existing = newTestUser();
    await signupViaApi(request, existing);

    await page.goto('/signup');
    await page.getByLabel('Name').fill('Second Person');
    await page.getByLabel('Email').fill(existing.email.toUpperCase());
    await page.getByLabel('Password').fill('another-password');

    const signupResponse = page.waitForResponse((response) =>
      response.url().endsWith('/api/v1/auth/signup'),
    );
    await page.getByRole('button', { name: 'Create account' }).click();
    const response = await signupResponse;

    expect(response.status()).toBe(409);
    expect(await response.json()).toMatchObject({ error: { code: 'EMAIL_TAKEN' } });
    await expect(page.getByText('An account with this email already exists.')).toBeVisible();
    await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');
  });

  test('Edge cases: wrong password returns 401 "Invalid email or password"', async ({
    page,
    request,
  }) => {
    const user = newTestUser();
    await signupViaApi(request, user);

    await page.goto('/login');
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill('definitely-the-wrong-password');

    const loginResponse = page.waitForResponse((response) =>
      response.url().endsWith('/api/v1/auth/login'),
    );
    await page.getByRole('button', { name: 'Sign in' }).click();

    expect((await loginResponse).status()).toBe(401);
    await expect(page.getByRole('alert')).toHaveText('Invalid email or password.');
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe('Database schema (checked through the API)', () => {
  test('Default role: a user created without a role is saved as CUSTOMER', async ({ request }) => {
    const signup = await request.post('/api/v1/auth/signup', { data: newTestUser() });

    expect(signup.status()).toBe(201);
    expect(await signup.json()).toMatchObject({ data: { role: 'CUSTOMER' } });
  });

  test('Uniqueness: a duplicate email differing only in case is a unique violation', async ({
    request,
  }) => {
    const user = newTestUser();
    await signupViaApi(request, user);

    const duplicate = await request.post('/api/v1/auth/signup', {
      data: newTestUser({ email: user.email.toUpperCase() }),
    });

    expect(duplicate.status()).toBe(409);
    expect(await duplicate.json()).toMatchObject({ error: { code: 'EMAIL_TAKEN' } });
  });
});
