import { award, listProgress, type ProgressRow } from '@/shared/db/progress';
import { isoDay, now } from './time';
import { earn } from './progress';

const DAY = 86400;

/** Days in a row with a verified ledger, up to today. A day not over yet doesn't break it. */
export function streak(rows: Pick<ProgressRow, 'badge'>[], at = now()): number {
  const days = new Set(rows.filter((r) => r.badge.startsWith('verified:')).map((r) => r.badge.slice(9)));
  let n = 0;
  let t = days.has(isoDay(at)) ? at : at - DAY;
  while (days.has(isoDay(t))) {
    n++;
    t -= DAY;
  }
  return n;
}

/** Call after a ledger was verified. Once a day it counts towards the streak and its badges. */
export function verifiedToday() {
  award(`verified:${isoDay(now())}`, 0);
  const days = streak(listProgress());
  if (days >= 7) earn('verifier-7');
  if (days >= 30) earn('verifier-30');
}
