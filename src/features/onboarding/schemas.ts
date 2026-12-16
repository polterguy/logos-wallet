import { z } from 'zod';
import { passphraseSchema } from '@/shared/forms';

export const newPassphraseSchema = z
  .object({ passphrase: passphraseSchema, repeat: z.string() })
  .refine((v) => v.passphrase === v.repeat, { path: ['repeat'], message: "The two passphrases don't match" });
export type NewPassphrase = z.infer<typeof newPassphraseSchema>;

export const restoreSchema = z.object({
  passphrase: z.string().min(1, 'Enter the passphrase of this backup'),
});
export const importKeySchema = z.object({ key: z.string().trim().min(1, 'Paste your key') });

/** A rough guide, not a rule: length counts most, then variety. */
export function strengthHint(p: string): string | undefined {
  if (p.length < 10) return undefined;
  const variety = new Set(p.toLowerCase()).size;
  const words = p
    .trim()
    .split(/[\s-]+/)
    .filter((w) => w.length > 2).length;
  if (variety < 6) return 'Easy to guess: it repeats a few characters.';
  if (p.length >= 20 || words >= 4) return undefined;
  return p.length < 14 ? 'Fine, but four or more random words would be much stronger.' : undefined;
}
