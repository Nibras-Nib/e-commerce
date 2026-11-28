import type { AuthUser } from '@ecommerce/shared';

import { prisma } from '../lib/prisma.js';

/** Columns safe to return to the client: never passwordHash or tokenVersion. */
const publicUserSelect = { id: true, email: true, name: true, role: true } as const;

export type UserWithCredentials = AuthUser & { passwordHash: string; tokenVersion: number };

export async function findUserById(id: string): Promise<AuthUser | null> {
  return prisma.user.findUnique({ where: { id }, select: publicUserSelect });
}

/** What requireAuth needs: role (for authorization) and tokenVersion (for revocation). */
export async function findUserAuthState(
  id: string,
): Promise<{ id: string; role: AuthUser['role']; tokenVersion: number } | null> {
  return prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true, tokenVersion: true },
  });
}

/** Email is citext, so this lookup is case-insensitive. */
export async function findUserWithCredentialsByEmail(
  email: string,
): Promise<UserWithCredentials | null> {
  return prisma.user.findUnique({
    where: { email },
    select: { ...publicUserSelect, passwordHash: true, tokenVersion: true },
  });
}

/** Creates a user. Role is never passed: the database default (CUSTOMER) applies. */
export async function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
}): Promise<AuthUser & { tokenVersion: number }> {
  return prisma.user.create({
    data: { name: input.name, email: input.email, passwordHash: input.passwordHash },
    select: { ...publicUserSelect, tokenVersion: true },
  });
}
