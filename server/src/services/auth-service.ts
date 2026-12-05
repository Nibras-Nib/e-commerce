import type { AuthUser, LoginBody, SignupBody } from '@ecommerce/shared';
import bcrypt from 'bcryptjs';

import { Prisma } from '../generated/prisma/client.js';
import { ConflictError, UnauthorizedError } from '../lib/errors.js';
import { signAuthToken } from '../lib/jwt.js';
import { createUser, findUserById, findUserWithCredentialsByEmail } from '../models/user-model.js';
import { mergeGuestCart } from './cart-service.js';

const BCRYPT_COST = 12;

/** Compared against when the email doesn't exist, so login takes the same time either way. */
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('timing-safe-dummy-password', BCRYPT_COST);

export type AuthResult = { user: AuthUser; token: string };

function toAuthUser(user: AuthUser): AuthUser {
  return { id: user.id, email: user.email, name: user.name, role: user.role };
}

/**
 * Creates a CUSTOMER account. `guestTokenHash` is the visitor's guest cart cookie, if any:
 * that cart is merged into the new account's cart.
 */
export async function signup(input: SignupBody, guestTokenHash?: string): Promise<AuthResult> {
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);

  let created: Awaited<ReturnType<typeof createUser>>;
  try {
    created = await createUser({ name: input.name, email: input.email, passwordHash });
  } catch (err) {
    // Email is the only unique column a sign-up can collide on (citext: case-insensitive).
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new ConflictError('An account with this email already exists.', 'EMAIL_TAKEN', {
        cause: err,
      });
    }
    throw err;
  }

  if (guestTokenHash) await mergeGuestCart(created.id, guestTokenHash);
  const token = await signAuthToken({ sub: created.id, ver: created.tokenVersion });
  return { user: toAuthUser(created), token };
}

/** Checks credentials. A guest cart (`guestTokenHash`) is merged into the user's cart. */
export async function login(input: LoginBody, guestTokenHash?: string): Promise<AuthResult> {
  const user = await findUserWithCredentialsByEmail(input.email);
  const passwordMatches = await bcrypt.compare(
    input.password,
    user?.passwordHash ?? DUMMY_PASSWORD_HASH,
  );

  // Same message whether the email or the password was wrong (docs/auth.md).
  if (!user || !passwordMatches) throw new UnauthorizedError('Invalid email or password.');

  if (guestTokenHash) await mergeGuestCart(user.id, guestTokenHash);
  const token = await signAuthToken({ sub: user.id, ver: user.tokenVersion });
  return { user: toAuthUser(user), token };
}

export async function getCurrentUser(userId: string): Promise<AuthUser> {
  const user = await findUserById(userId);
  if (!user) throw new UnauthorizedError();
  return user;
}
