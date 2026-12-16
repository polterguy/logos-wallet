import { z } from 'zod';
import { isAmount, isPublicKey, parseAmount } from '@/core';

/** Typed text to a smallest-units string. */
export const amountSchema = (precision: number, o: { max?: bigint; maxMessage?: string } = {}) =>
  z.string().transform((text, ctx) => {
    const fail = (message: string) => {
      ctx.addIssue({ code: 'custom', message });
      return z.NEVER;
    };
    if (!text.trim()) return fail('Enter an amount');
    let units: string;
    try {
      units = parseAmount(text, precision);
    } catch (e) {
      return fail(e instanceof Error ? e.message : 'Enter a number');
    }
    // "007" is a fine thing to type, but the payload needs "7".
    units = BigInt(units).toString();
    if (units === '0') return fail('Enter more than zero');
    if (!isAmount(units)) return fail('That is more than LOGOS allows');
    if (o.max !== undefined && BigInt(units) > o.max) return fail(o.maxMessage ?? 'More than you have');
    return units;
  });

export const publicKeySchema = z.string().trim().refine(isPublicKey, "That isn't a LOGOS public key");
export const passphraseSchema = z.string().min(10, 'Use at least 10 characters');

/** What's typed, as units, or undefined while it isn't a number yet. For previews and warnings. */
export function tryParse(text: string | undefined, precision: number): bigint | undefined {
  try {
    return text ? BigInt(parseAmount(text, precision)) : undefined;
  } catch {
    return undefined;
  }
}
