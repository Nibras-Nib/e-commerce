import { z } from 'zod';

/**
 * Admins type prices in taka ("1250" or "1250.50"); the API takes whole paisa (cents). The
 * conversion happens only here, on the way in and out of a form (docs/ui.md, "Forms").
 */
const TAKA_PATTERN = /^\d{1,7}(\.\d{1,2})?$/;

export function takaToCents(taka: string): number {
  return Math.round(Number(taka) * 100);
}

export function centsToTaka(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

/** A required price field in taka. */
export const takaField = z
  .string()
  .trim()
  .min(1, 'Enter a price')
  .regex(TAKA_PATTERN, 'Enter a price like 1250 or 1250.50')
  .refine((value) => takaToCents(value) > 0, 'The price must be more than 0');

/** An optional per-size price in taka: blank means "use the product's price". */
export const optionalTakaField = z
  .string()
  .trim()
  .refine((value) => value === '' || TAKA_PATTERN.test(value), 'Enter a price like 1250 or 1250.50')
  .refine((value) => value === '' || takaToCents(value) > 0, 'The price must be more than 0');

/** A stock count typed into a text field. */
export const stockField = z
  .string()
  .trim()
  .min(1, 'Enter the stock')
  .regex(/^\d+$/, 'Enter a whole number, 0 or more');

export function optionalTakaToCents(taka: string): number | null {
  return taka.trim() === '' ? null : takaToCents(taka);
}
