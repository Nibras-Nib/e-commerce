/**
 * Makes an existing account an admin. Sign-up never creates admins (docs/admin.md), so this is
 * how the first one is made, until an admin user-management screen exists.
 *
 *   npm run admin:promote -w @ecommerce/server -- someone@example.com
 *
 * The account must already exist (sign up first). Its tokenVersion is bumped, so any open
 * session ends and the person signs in again with the new role.
 */
import { z } from 'zod';

import { prisma } from '../src/lib/prisma.js';

const emailSchema = z.email(
  'Pass the account email, e.g. npm run admin:promote -- you@example.com',
);

async function main(): Promise<void> {
  const parsed = emailSchema.safeParse(process.argv[2]?.trim());
  if (!parsed.success) {
    console.error(parsed.error.issues[0]?.message ?? 'Invalid email');
    process.exitCode = 1;
    return;
  }

  // email is citext, so the match ignores case.
  const { count } = await prisma.user.updateMany({
    where: { email: parsed.data },
    data: { role: 'ADMIN', tokenVersion: { increment: 1 } },
  });

  if (count === 0) {
    console.error(`No account with the email ${parsed.data}. Sign up first, then run this again.`);
    process.exitCode = 1;
    return;
  }
  console.log(`${parsed.data} is now an admin. Sign in again to see the Admin link.`);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
