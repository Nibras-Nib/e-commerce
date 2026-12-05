import { randomUUID } from 'node:crypto';

import { describe, expect, it, jest } from '@jest/globals';

import type * as Jwt from '../lib/jwt.js';
import type * as UserModel from '../models/user-model.js';

const DUMMY_PASSWORD_HASH = 'dummy-password-hash';

const createUser = jest.fn<typeof UserModel.createUser>();
const findUserById = jest.fn<typeof UserModel.findUserById>();
const findUserWithCredentialsByEmail = jest.fn<typeof UserModel.findUserWithCredentialsByEmail>();
const signAuthToken = jest.fn<typeof Jwt.signAuthToken>();
const hash = jest.fn<(password: string, cost: number) => Promise<string>>();
const compare = jest.fn<(password: string, passwordHash: string) => Promise<boolean>>();

jest.unstable_mockModule('../models/user-model.js', () => ({
  createUser,
  findUserById,
  findUserWithCredentialsByEmail,
  findUserAuthState: jest.fn(),
}));
jest.unstable_mockModule('./cart-service.js', () => ({ mergeGuestCart: jest.fn() }));
jest.unstable_mockModule('../lib/jwt.js', () => ({ signAuthToken, verifyAuthToken: jest.fn() }));
jest.unstable_mockModule('bcryptjs', () => ({
  default: { hash, compare, hashSync: (): string => DUMMY_PASSWORD_HASH },
}));

const { getCurrentUser, login, signup } = await import('./auth-service.js');
const { ConflictError, UnauthorizedError } = await import('../lib/errors.js');
const { Prisma } = await import('../generated/prisma/client.js');

type StoredUser = UserModel.UserWithCredentials;

function makeUser(overrides: Partial<StoredUser> = {}): StoredUser {
  return {
    id: randomUUID(),
    email: `user-${randomUUID()}@example.com`,
    name: 'Test User',
    role: 'CUSTOMER',
    passwordHash: `hash-${randomUUID()}`,
    tokenVersion: 0,
    ...overrides,
  };
}

function uniqueViolation(): InstanceType<typeof Prisma.PrismaClientKnownRequestError> {
  return new Prisma.PrismaClientKnownRequestError(
    'Unique constraint failed on the fields: (`email`)',
    {
      code: 'P2002',
      clientVersion: 'test',
    },
  );
}

describe('signup', () => {
  it('stores a bcrypt hash at cost 12, never the plain password', async () => {
    const user = makeUser();
    hash.mockResolvedValue(user.passwordHash);
    createUser.mockResolvedValue(user);
    signAuthToken.mockResolvedValue('token');

    await signup({ name: user.name, email: user.email, password: 'correct-horse' });

    expect(hash).toHaveBeenCalledWith('correct-horse', 12);
    expect(createUser).toHaveBeenCalledWith({
      name: user.name,
      email: user.email,
      passwordHash: user.passwordHash,
    });
  });

  it('never passes a role, so the database default (CUSTOMER) applies', async () => {
    const user = makeUser();
    hash.mockResolvedValue(user.passwordHash);
    createUser.mockResolvedValue(user);
    signAuthToken.mockResolvedValue('token');

    await signup({ name: user.name, email: user.email, password: 'correct-horse' });

    expect(createUser).toHaveBeenCalledWith(
      expect.not.objectContaining({ role: expect.anything() }),
    );
  });

  it('returns the public user and a token signed with the user id and token version', async () => {
    const user = makeUser({ tokenVersion: 4 });
    hash.mockResolvedValue(user.passwordHash);
    createUser.mockResolvedValue(user);
    signAuthToken.mockResolvedValue('signed-token');

    const result = await signup({ name: user.name, email: user.email, password: 'correct-horse' });

    expect(signAuthToken).toHaveBeenCalledWith({ sub: user.id, ver: 4 });
    expect(result).toEqual({
      user: { id: user.id, email: user.email, name: user.name, role: 'CUSTOMER' },
      token: 'signed-token',
    });
  });

  it('turns a duplicate email into a 409 EMAIL_TAKEN error that keeps the cause', async () => {
    const violation = uniqueViolation();
    hash.mockResolvedValue('hash');
    createUser.mockRejectedValue(violation);

    const attempt = signup({
      name: 'Taken',
      email: 'taken@example.com',
      password: 'correct-horse',
    });

    await expect(attempt).rejects.toBeInstanceOf(ConflictError);
    await expect(attempt).rejects.toMatchObject({
      status: 409,
      code: 'EMAIL_TAKEN',
      message: 'An account with this email already exists.',
      cause: violation,
    });
    expect(signAuthToken).not.toHaveBeenCalled();
  });

  it('rethrows other Prisma errors unchanged', async () => {
    const otherError = new Prisma.PrismaClientKnownRequestError('Foreign key failed', {
      code: 'P2003',
      clientVersion: 'test',
    });
    hash.mockResolvedValue('hash');
    createUser.mockRejectedValue(otherError);

    await expect(
      signup({ name: 'User', email: 'user@example.com', password: 'correct-horse' }),
    ).rejects.toBe(otherError);
  });

  it('rethrows unexpected errors unchanged', async () => {
    const outage = new Error('connection refused');
    hash.mockResolvedValue('hash');
    createUser.mockRejectedValue(outage);

    await expect(
      signup({ name: 'User', email: 'user@example.com', password: 'correct-horse' }),
    ).rejects.toBe(outage);
  });
});

describe('login', () => {
  it('returns the public user and a token when the password matches', async () => {
    const user = makeUser({ tokenVersion: 2 });
    findUserWithCredentialsByEmail.mockResolvedValue(user);
    compare.mockResolvedValue(true);
    signAuthToken.mockResolvedValue('signed-token');

    const result = await login({ email: user.email, password: 'correct-horse' });

    expect(findUserWithCredentialsByEmail).toHaveBeenCalledWith(user.email);
    expect(compare).toHaveBeenCalledWith('correct-horse', user.passwordHash);
    expect(signAuthToken).toHaveBeenCalledWith({ sub: user.id, ver: 2 });
    expect(result).toEqual({
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      token: 'signed-token',
    });
  });

  it('never returns the password hash or token version', async () => {
    const user = makeUser();
    findUserWithCredentialsByEmail.mockResolvedValue(user);
    compare.mockResolvedValue(true);
    signAuthToken.mockResolvedValue('token');

    const result = await login({ email: user.email, password: 'correct-horse' });

    expect(result.user).not.toHaveProperty('passwordHash');
    expect(result.user).not.toHaveProperty('tokenVersion');
  });

  it('rejects a wrong password with a 401 and no token', async () => {
    const user = makeUser();
    findUserWithCredentialsByEmail.mockResolvedValue(user);
    compare.mockResolvedValue(false);

    const attempt = login({ email: user.email, password: 'wrong-password' });

    await expect(attempt).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(attempt).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHENTICATED',
      message: 'Invalid email or password.',
    });
    expect(signAuthToken).not.toHaveBeenCalled();
  });

  it('rejects an unknown email with the same error as a wrong password', async () => {
    findUserWithCredentialsByEmail.mockResolvedValue(null);
    compare.mockResolvedValue(false);

    await expect(
      login({ email: `nobody-${randomUUID()}@example.com`, password: 'whatever' }),
    ).rejects.toMatchObject({ status: 401, message: 'Invalid email or password.' });
    expect(signAuthToken).not.toHaveBeenCalled();
  });

  it('still runs bcrypt against a dummy hash for an unknown email, so timing does not leak it', async () => {
    findUserWithCredentialsByEmail.mockResolvedValue(null);
    compare.mockResolvedValue(false);

    await expect(login({ email: 'nobody@example.com', password: 'whatever' })).rejects.toThrow();

    expect(compare).toHaveBeenCalledWith('whatever', DUMMY_PASSWORD_HASH);
  });

  it('rejects even if the dummy-hash comparison somehow matched', async () => {
    findUserWithCredentialsByEmail.mockResolvedValue(null);
    compare.mockResolvedValue(true);

    await expect(
      login({ email: 'nobody@example.com', password: 'whatever' }),
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });
});

describe('getCurrentUser', () => {
  it('returns the user for an existing id', async () => {
    const { passwordHash: _hash, tokenVersion: _ver, ...publicUser } = makeUser();
    findUserById.mockResolvedValue(publicUser);

    await expect(getCurrentUser(publicUser.id)).resolves.toEqual(publicUser);
    expect(findUserById).toHaveBeenCalledWith(publicUser.id);
  });

  it('rejects with a 401 when the user no longer exists', async () => {
    findUserById.mockResolvedValue(null);

    await expect(getCurrentUser(randomUUID())).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHENTICATED',
    });
  });
});
