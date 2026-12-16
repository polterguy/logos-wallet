import { z } from 'zod';
import type { EconomyRow } from '@/shared/db/economies';
import { amountSchema, publicKeySchema } from '@/shared/forms';
import { money } from '@/shared/lib/format';
import { now } from '@/shared/lib/time';

export const MIN_LOCK = 2 * 3600;
/** The protocol allows 24 hours by the server's clock, so stay a little under. */
export const MAX_LOCK = 24 * 3600 - 300;

export const dealSchema = (give: EconomyRow, get: EconomyRow, balance: bigint, me: string | undefined) =>
  z.object({
    giveAmount: amountSchema(give.precision, {
      max: balance,
      maxMessage: `More than your ${money(balance, give)}`,
    }),
    getAmount: amountSchema(get.precision),
    other: publicKeySchema.refine((k) => k !== me, "That's your own wallet"),
    expires: z
      .number()
      .refine(
        (t) => t >= now() + MIN_LOCK - 120,
        'Leave at least 2 hours: they need time to lock, and you to claim',
      )
      .refine((t) => t <= now() + 24 * 3600 - 60, 'At most 24 hours from now'),
  });
export type DealForm = { giveAmount: string; getAmount: string; other: string; expires: number };
