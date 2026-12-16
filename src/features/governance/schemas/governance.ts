import { z } from 'zod';
import { isServerUrl, MAX_SUPPLY, type EconomyState } from '@/core';
import type { EconomyRow } from '@/shared/db/economies';
import { amountSchema, DAY, publicKeySchema } from '@/shared/forms';
import { now } from '@/shared/lib/time';

export const TYPES = [
  { value: 'mint', label: 'Mint' },
  { value: 'elder.add', label: 'Add elder' },
  { value: 'elder.remove', label: 'Remove' },
  { value: 'server.migrate', label: 'Move server' },
] as const;
export type ProposalForm = {
  type: (typeof TYPES)[number]['value'];
  amount: string;
  recipient: string;
  elder: string;
  remove: string;
  server: string;
  reason: string;
  expires: number;
};

/** Each type checks only its own fields, against the state this phone verified. */
export function proposalSchema(e: EconomyRow, state: EconomyState) {
  const registered = publicKeySchema.refine(
    (k) => state.wallets.has(k),
    `That wallet isn't registered in ${e.name}`,
  );
  const base = {
    reason: z.string().max(500),
    expires: z
      .number()
      .refine((t) => t > now() + 60, 'Pick a time in the future')
      .refine((t) => t <= now() + 30 * DAY, 'At most 30 days from now'),
  };
  const unused = { amount: z.any(), recipient: z.any(), elder: z.any(), remove: z.any(), server: z.any() };
  return z.discriminatedUnion('type', [
    z.object({
      ...unused,
      ...base,
      type: z.literal('mint'),
      amount: amountSchema(e.precision, {
        max: MAX_SUPPLY - state.supply,
        maxMessage: 'More than LOGOS allows in one economy',
      }),
      recipient: registered,
    }),
    z.object({
      ...unused,
      ...base,
      type: z.literal('elder.add'),
      elder: registered.refine((k) => !state.elders.has(k), 'Already an elder'),
    }),
    z.object({
      ...unused,
      ...base,
      type: z.literal('elder.remove'),
      remove: z.string().refine((k) => state.elders.has(k), 'Pick an elder'),
    }),
    z.object({
      ...unused,
      ...base,
      type: z.literal('server.migrate'),
      server: z
        .string()
        .trim()
        .transform((s) => s.replace(/\/+$/, ''))
        .refine(isServerUrl, 'Enter the https address of the new server')
        .refine((s) => s !== e.home, 'That is the home already'),
    }),
  ]);
}
