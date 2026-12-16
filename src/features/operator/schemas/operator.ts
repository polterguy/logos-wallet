import { z } from 'zod';
import { formats, isServerUrl } from '@/core';
import { amountSchema } from '@/shared/forms';

const address = z
  .string()
  .trim()
  .transform((s) => s.replace(/\/+$/, ''));
export const serverSchema = address.refine(
  isServerUrl,
  'Enter the https address, ending in /magic/modules/logos/v1',
);
export const signInSchema = z.object({
  server: serverSchema,
  username: z.string().trim().min(1, 'Enter your username'),
  password: z.string().min(1, 'Enter your password'),
});
export const replicaSchema = z.object({ source: serverSchema });

export const genesisSchema = z
  .object({
    name: z.string().trim().regex(formats.name, 'Letters, digits, space, dot, dash and underscore, up to 64'),
    currency: z
      .string()
      .trim()
      .regex(formats.currency, 'Letters, digits, space, dot, dash and underscore, up to 32'),
    symbol: z.string().trim().toUpperCase().regex(formats.symbol, 'A to Z and 0 to 9, up to 8'),
    precision: z.string().regex(formats.precision, '0 to 8'),
    supply: z.string(),
  })
  .transform((v, ctx) => {
    const r = amountSchema(Number(v.precision)).safeParse(v.supply);
    if (!r.success) ctx.addIssue({ code: 'custom', path: ['supply'], message: r.error.issues[0].message });
    return { ...v, supply: r.data ?? '0' };
  });
export type GenesisForm = {
  name: string;
  currency: string;
  symbol: string;
  precision: string;
  supply: string;
};
