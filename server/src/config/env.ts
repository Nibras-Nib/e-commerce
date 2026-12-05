import { z } from 'zod';

/** A duration like `15m`, `12h` or `7d`; jose accepts the same format for `exp`. */
const DURATION_PATTERN = /^(\d+)([smhd])$/;

const UNIT_MS: Record<string, number> = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_URL: z
    .string()
    .min(1, 'CLIENT_URL is required')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),
    ),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must be at least 32 characters of random data')
    .refine((value) => value !== 'change-me', 'JWT_SECRET is still the placeholder value'),
  JWT_EXPIRES_IN: z
    .string()
    .regex(DURATION_PATTERN, 'JWT_EXPIRES_IN must look like 15m, 12h or 7d')
    .default('7d'),
  // Cloudinary (product photos, docs/cloudinary.md). The secret never leaves the server.
  CLOUDINARY_CLOUD_NAME: z.string().min(1, 'CLOUDINARY_CLOUD_NAME is required'),
  CLOUDINARY_API_KEY: z.string().min(1, 'CLOUDINARY_API_KEY is required'),
  CLOUDINARY_API_SECRET: z.string().min(1, 'CLOUDINARY_API_SECRET is required'),
  CLOUDINARY_ROOT_FOLDER: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]+$/, 'CLOUDINARY_ROOT_FOLDER must be one folder name, e.g. JEWELT')
    .default('JEWELT'),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid server configuration:\n${problems}`);
  }
  return result.data;
}

/** Validated config. Importing this module throws at startup if a variable is missing or weak. */
export const env: Env = loadEnv();

/** Converts a validated duration like `7d` into milliseconds. */
export function durationToMs(duration: string): number {
  const match = DURATION_PATTERN.exec(duration);
  const amount = match?.[1];
  const unit = match?.[2];
  const unitMs = unit === undefined ? undefined : UNIT_MS[unit];
  if (amount === undefined || unitMs === undefined) {
    throw new Error(`Invalid duration: ${duration}`);
  }
  return Number(amount) * unitMs;
}
