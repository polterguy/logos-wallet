import { z } from 'zod';
import type { EconomyRow } from '@/shared/db/economies';
import { amountSchema, publicKeySchema } from '@/shared/forms';
import { money } from '@/shared/lib/format';

export const sendSchema = (economy: EconomyRow, balance: bigint, me: string | undefined) =>
  z.object({
    to: publicKeySchema.refine((k) => k !== me, "That's your own wallet"),
    amount: amountSchema(economy.precision, {
      max: balance,
      maxMessage: `More than your ${money(balance, economy)}`,
    }),
  });
export type SendForm = { to: string; amount: string };

/** Asking for an amount is optional. */
export const requestSchema = (precision: number) =>
  z.object({ amount: z.union([z.literal(''), amountSchema(precision)]) });
