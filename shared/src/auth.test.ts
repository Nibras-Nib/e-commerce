import { describe, expect, it } from '@jest/globals';
import type { z } from 'zod';

import { authUserSchema, loginBodySchema, roleSchema, signupBodySchema } from './auth.js';

/** Messages of every issue, grouped by field path (`email`, `password`, ...). */
function fieldErrors(schema: z.ZodType, input: unknown): Record<string, string[]> {
  const result = schema.safeParse(input);
  if (result.success) return {};
  const errors: Record<string, string[]> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join('.');
    errors[key] = [...(errors[key] ?? []), issue.message];
  }
  return errors;
}

function validSignup(): { name: string; email: string; password: string } {
  return { name: 'Ayesha Rahman', email: 'ayesha@example.com', password: 'correct-horse' };
}

describe('signupBodySchema', () => {
  it('accepts a valid sign-up', () => {
    expect(signupBodySchema.parse(validSignup())).toEqual(validSignup());
  });

  it('trims the name and email', () => {
    const parsed = signupBodySchema.parse({
      ...validSignup(),
      name: '  Ayesha  ',
      email: '  ayesha@example.com ',
    });
    expect(parsed.name).toBe('Ayesha');
    expect(parsed.email).toBe('ayesha@example.com');
  });

  it('strips a role sent by the client, so nobody can sign up as admin', () => {
    const parsed = signupBodySchema.parse({ ...validSignup(), role: 'ADMIN' });
    expect(parsed).not.toHaveProperty('role');
  });

  it('rejects a missing or blank name', () => {
    expect(fieldErrors(signupBodySchema, { ...validSignup(), name: '   ' })).toEqual({
      name: ['Enter your name'],
    });
    expect(fieldErrors(signupBodySchema, { ...validSignup(), name: undefined })).toHaveProperty(
      'name',
    );
  });

  it('accepts a 100-character name and rejects 101 characters', () => {
    expect(signupBodySchema.safeParse({ ...validSignup(), name: 'a'.repeat(100) }).success).toBe(
      true,
    );
    expect(fieldErrors(signupBodySchema, { ...validSignup(), name: 'a'.repeat(101) })).toEqual({
      name: ['Enter a shorter name'],
    });
  });

  it('rejects an empty email', () => {
    expect(fieldErrors(signupBodySchema, { ...validSignup(), email: '' })).toEqual({
      email: ['Enter your email'],
    });
  });

  it.each(['ayesha', 'ayesha@', '@example.com', 'ayesha@example', 'a b@example.com'])(
    'rejects the malformed email %p',
    (email) => {
      expect(fieldErrors(signupBodySchema, { ...validSignup(), email })).toEqual({
        email: ['Enter a valid email'],
      });
    },
  );

  it('rejects an email longer than 254 characters', () => {
    const email = `${'a'.repeat(243)}@example.com`; // 255 characters
    expect(fieldErrors(signupBodySchema, { ...validSignup(), email }).email).toContain(
      'Enter a shorter email',
    );
  });

  it('accepts an 8-character password and rejects 7 characters', () => {
    expect(signupBodySchema.safeParse({ ...validSignup(), password: '12345678' }).success).toBe(
      true,
    );
    expect(fieldErrors(signupBodySchema, { ...validSignup(), password: '1234567' })).toEqual({
      password: ['Use at least 8 characters'],
    });
  });

  it('accepts a password of exactly 72 bytes and rejects 73 bytes', () => {
    expect(signupBodySchema.safeParse({ ...validSignup(), password: 'a'.repeat(72) }).success).toBe(
      true,
    );
    expect(fieldErrors(signupBodySchema, { ...validSignup(), password: 'a'.repeat(73) })).toEqual({
      password: ['Use a shorter password'],
    });
  });

  it('counts multi-byte characters by UTF-8 bytes, not by characters', () => {
    // '€' is 3 bytes, '😀' is 4 bytes in UTF-8
    expect(signupBodySchema.safeParse({ ...validSignup(), password: '€'.repeat(24) }).success).toBe(
      true,
    );
    expect(fieldErrors(signupBodySchema, { ...validSignup(), password: '€'.repeat(25) })).toEqual({
      password: ['Use a shorter password'],
    });
    expect(
      signupBodySchema.safeParse({ ...validSignup(), password: '😀'.repeat(18) }).success,
    ).toBe(true);
    expect(fieldErrors(signupBodySchema, { ...validSignup(), password: '😀'.repeat(19) })).toEqual({
      password: ['Use a shorter password'],
    });
  });

  it('reports every invalid field at once', () => {
    expect(
      Object.keys(fieldErrors(signupBodySchema, { name: '', email: 'x', password: 'y' })),
    ).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });
});

describe('loginBodySchema', () => {
  it('accepts a valid login and trims the email', () => {
    expect(loginBodySchema.parse({ email: ' ayesha@example.com ', password: 'secret' })).toEqual({
      email: 'ayesha@example.com',
      password: 'secret',
    });
  });

  it('does not apply the sign-up password rules, so old passwords still log in', () => {
    expect(loginBodySchema.safeParse({ email: 'ayesha@example.com', password: 'x' }).success).toBe(
      true,
    );
  });

  it('rejects an empty password', () => {
    expect(fieldErrors(loginBodySchema, { email: 'ayesha@example.com', password: '' })).toEqual({
      password: ['Enter your password'],
    });
  });

  it('rejects a malformed email', () => {
    expect(fieldErrors(loginBodySchema, { email: 'nope', password: 'secret' })).toEqual({
      email: ['Enter a valid email'],
    });
  });
});

describe('roleSchema', () => {
  it.each(['CUSTOMER', 'ADMIN'])('accepts %p', (role) => {
    expect(roleSchema.parse(role)).toBe(role);
  });

  it.each(['customer', 'SUPERADMIN', ''])('rejects %p', (role) => {
    expect(roleSchema.safeParse(role).success).toBe(false);
  });
});

describe('authUserSchema', () => {
  function validUser(): { id: string; email: string; name: string; role: string } {
    return {
      id: '6f1c2a8e-4b7d-4c1e-9a3f-2d5e8b9c0a11',
      email: 'ayesha@example.com',
      name: 'Ayesha',
      role: 'CUSTOMER',
    };
  }

  it('accepts a public user', () => {
    expect(authUserSchema.parse(validUser())).toEqual(validUser());
  });

  it('strips private fields such as the password hash and token version', () => {
    const parsed = authUserSchema.parse({ ...validUser(), passwordHash: 'x', tokenVersion: 3 });
    expect(parsed).not.toHaveProperty('passwordHash');
    expect(parsed).not.toHaveProperty('tokenVersion');
  });

  it('rejects an id that is not a UUID', () => {
    expect(fieldErrors(authUserSchema, { ...validUser(), id: '123' })).toHaveProperty('id');
  });

  it('rejects an unknown role', () => {
    expect(fieldErrors(authUserSchema, { ...validUser(), role: 'OWNER' })).toHaveProperty('role');
  });
});
