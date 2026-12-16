import { formatAmount } from '@/core';
import type { EconomyRow, EntryRow } from '@/shared/db/economies';
import { fingerprint, hostOf } from '@/shared/lib/format';
import type { IconName } from '@/shared/ui';

type Look = { title: string; detail: string; icon: IconName; tone: 'accent' | 'info' | 'warn' | 'up' };

/** One ledger entry in plain words. */
export function describe(e: EntryRow, economy: EconomyRow, name: (key: string) => string): Look {
  const p = JSON.parse(e.payload) as Record<string, string>;
  const amount = (v: string) => `${formatAmount(v, economy.precision)} ${economy.symbol}`;
  switch (e.type) {
    case 'genesis':
      return {
        title: 'Genesis',
        detail: `${amount(p.initial_supply)} · founded by ${name(p.founder)}`,
        icon: 'mint',
        tone: 'warn',
      };
    case 'wallet.create':
      return { title: 'New wallet', detail: `fingerprint ${fingerprint(p.key)}`, icon: 'user', tone: 'info' };
    case 'transfer':
      return {
        title: 'Transfer',
        detail: `${amount(p.amount)} · ${name(p.sender)} → ${name(p.recipient)}`,
        icon: 'send',
        tone: 'accent',
      };
    case 'exchange.lock':
      return {
        title: 'Lock',
        detail: `${amount(p.amount)} · ${name(p.sender)} for ${name(p.recipient)}`,
        icon: 'swap',
        tone: 'info',
      };
    case 'exchange.claim':
      return { title: 'Claim', detail: `lock ${p.lock.slice(0, 8)} paid out`, icon: 'check', tone: 'up' };
    case 'exchange.refund':
      return {
        title: 'Refund',
        detail: `lock ${p.lock.slice(0, 8)} returned`,
        icon: 'refresh',
        tone: 'info',
      };
    case 'mint':
      return {
        title: 'Mint',
        detail: `${amount(p.amount)} to ${name(p.recipient)}`,
        icon: 'mint',
        tone: 'warn',
      };
    case 'elder.add':
      return { title: 'New elder', detail: name(p.elder), icon: 'users', tone: 'info' };
    case 'elder.remove':
      return { title: 'Elder removed', detail: name(p.elder), icon: 'users', tone: 'warn' };
    case 'server.migrate':
      return { title: 'Moved server', detail: `to ${hostOf(p.server)}`, icon: 'server', tone: 'warn' };
    default:
      return { title: e.type, detail: '', icon: 'hash', tone: 'info' };
  }
}

export const spacedHash = (h: string) => `${h.slice(0, 4)} ${h.slice(4, 8)} … ${h.slice(-4)}`;

/** Entries seen in each of the last `slots` five-minute spans, oldest first. */
export function lastHour(entries: EntryRow[], now: number, slots = 24): number[] {
  const out = new Array<number>(slots).fill(0);
  const span = 3600 / slots;
  for (const e of entries) {
    const back = Math.floor((now - e.seen_at) / span);
    if (e.seen_at && back >= 0 && back < slots) out[slots - 1 - back]++;
  }
  return out;
}
