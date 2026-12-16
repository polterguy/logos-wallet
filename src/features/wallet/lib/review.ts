import type { payloads } from '@/core';
import { formatAmount } from '@/core';
import type { EconomyRow } from '@/shared/db/economies';
import { shortKey } from '@/shared/lib/format';
import type { Review } from '@/shared/ui';

/** Words for one transfer, read from the payload itself, so the screen can't say something else than what is signed. */
export function reviewOf(
  built: ReturnType<typeof payloads.transfer>,
  economy: EconomyRow,
  name: string,
): Review {
  const f = built.fields;
  return {
    intro: 'You are sending',
    amount: { value: formatAmount(f.amount, economy.precision), symbol: economy.symbol },
    after: `to ${name}`,
    rows: [
      {
        icon: 'user',
        title: 'Recipient',
        subtitle:
          name === shortKey(f.recipient)
            ? f.recipient
            : `${f.recipient.slice(0, 18)}…${f.recipient.slice(-6)}`,
        mono: true,
      },
      { icon: 'server', title: 'Economy', subtitle: `${economy.name} · home server confirmed` },
      { icon: 'hash', title: 'Transfer number', subtitle: `Nonce ${f.nonce}` },
    ],
    payload: built.payload,
  };
}
