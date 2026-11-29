import { z } from 'zod';

export const roleSchema = z.enum(['CUSTOMER', 'ADMIN']);
export type Role = z.infer<typeof roleSchema>;

/** bcrypt ignores everything after the 72nd byte, so cap passwords by UTF-8 bytes, not characters. */
const PASSWORD_MAX_BYTES = 72;

function utf8ByteLength(value: string): number {
  let bytes = 0;
  for (const char of value) {
    const codePoint = char.codePointAt(0) ?? 0;
    if (codePoint <= 0x7f) bytes += 1;
    else if (codePoint <= 0x7ff) bytes += 2;
    else if (codePoint <= 0xffff) bytes += 3;
    else bytes += 4;
  }
  return bytes;
}

const emailSchema = z
  .string()
  .trim()
  .min(1, 'Enter your email')
  .max(254, 'Enter a shorter email')
  .pipe(z.email('Enter a valid email'));

const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .refine((value) => utf8ByteLength(value) <= PASSWORD_MAX_BYTES, 'Use a shorter password');

/** Sign-up body. There is deliberately no `role`: every sign-up creates a CUSTOMER. */
export const signupBodySchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(100, 'Enter a shorter name'),
  email: emailSchema,
  password: passwordSchema,
});
export type SignupBody = z.infer<typeof signupBodySchema>;

export const loginBodySchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password'),
});
export type LoginBody = z.infer<typeof loginBodySchema>;

/** The signed-in user as the API returns it. Never includes the password hash or token version. */
export const authUserSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  name: z.string(),
  role: roleSchema,
});
export type AuthUser = z.infer<typeof authUserSchema>;
