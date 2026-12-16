import { isPair, medianRate, type Lock } from '@/core';
import type { EconomyRow, EntryRow } from '@/shared/db/economies';

export type LedgerLock = Lock & {
  status: 'locked' | 'claimed' | 'refunded';
  sequence: number;
  /** When it was claimed or refunded: a signed time. */ ended?: number;
  secret?: string;
};

/** Every lock in the verified entries, with how it ended. */
export function locksFrom(entries: EntryRow[]): LedgerLock[] {
  const locks = new Map<string, LedgerLock>();
  for (const e of entries) {
    if (!e.type.startsWith('exchange.')) continue;
    const p = JSON.parse(e.payload) as Record<string, string>;
    if (e.type === 'exchange.lock') {
      locks.set(e.operation, {
        id: e.operation,
        sequence: e.sequence,
        status: 'locked',
        sender: p.sender,
        recipient: p.recipient,
        amount: p.amount,
        hashlock: p.hashlock,
        expires: p.expires,
        counter_economy: p.counter_economy,
        counter_server: p.counter_server,
        counter_amount: p.counter_amount,
      });
      continue;
    }
    const lock = locks.get(p.lock);
    if (lock)
      Object.assign(lock, {
        status: e.type === 'exchange.claim' ? 'claimed' : 'refunded',
        ended: Number(p.time),
        secret: p.secret,
      });
  }
  return [...locks.values()];
}

/** One completed trade: `give` of the first economy for `get` of the second, in smallest units. */
export type PairedTrade = {
  give: bigint;
  get: bigint;
  time: number;
  wallets: [string, string];
  hashlock: string;
};

/** The homes an economy has had: a lock names the home of its own time, which may be an earlier one. */
const homesOf = (e: EconomyRow, entries: EntryRow[]) => [
  (JSON.parse(e.genesis) as { server: string }).server,
  ...entries
    .filter((x) => x.type === 'server.migrate')
    .map((x) => (JSON.parse(x.payload) as { server: string }).server),
];

export type Book = { economy: EconomyRow; entries: EntryRow[] };

/** Trades between two economies, read from both verified ledgers and matched with the core's isPair. */
export function pairTrades(a: Book, b: Book): PairedTrade[] {
  const others = new Map(locksFrom(b.entries).map((l) => [l.hashlock, l]));
  const [homesA, homesB] = [homesOf(a.economy, a.entries), homesOf(b.economy, b.entries)];
  const out: PairedTrade[] = [];
  for (const x of locksFrom(a.entries)) {
    const y = others.get(x.hashlock);
    if (!y || !homesA.some((ha) => homesB.some((hb) => isPair(x, a.economy.id, ha, y, b.economy.id, hb))))
      continue;
    out.push({
      give: BigInt(x.amount),
      get: BigInt(y.amount),
      time: Math.max(x.ended ?? 0, y.ended ?? 0),
      wallets: [x.sender, y.sender],
      hashlock: x.hashlock,
    });
  }
  return out.sort((p, q) => p.time - q.time);
}

/** Units of `b` for one whole unit of `a`, as people say it. The raw rate is in smallest units. */
export const displayRate = (raw: number, a: EconomyRow, b: EconomyRow) =>
  raw * 10 ** (a.precision - b.precision);

export type PairSummary = {
  a: EconomyRow;
  b: EconomyRow;
  trades: PairedTrade[];
  /** Median of the last 30 days, or of all trades when there were none. In display units. */
  rate?: number;
  /** Change of the 7-day median against the median before it. */
  change?: number;
  wallets: number;
};

const DAY = 86400;
const median = (t: PairedTrade[]) => medianRate(t);

export function summarise(a: Book, b: Book, now: number): PairSummary {
  const trades = pairTrades(a, b);
  const recent = trades.filter((t) => t.time > now - 30 * DAY);
  const week = trades.filter((t) => t.time > now - 7 * DAY);
  const before = trades.filter((t) => t.time <= now - 7 * DAY);
  const raw = median(recent.length ? recent : trades);
  const [current, earlier] = [median(week), median(before)];
  return {
    a: a.economy,
    b: b.economy,
    trades,
    wallets: new Set(trades.flatMap((t) => t.wallets)).size,
    rate: raw === undefined ? undefined : displayRate(raw, a.economy, b.economy),
    change: current && earlier ? current / earlier - 1 : undefined,
  };
}

/** An amount of one currency in another, at the median rate. Undefined without trades between the two. */
export function convert(
  units: bigint,
  from: EconomyRow,
  to: EconomyRow,
  summaries: PairSummary[],
): bigint | undefined {
  if (from.id === to.id) return units;
  const s = summaries.find(
    (p) => (p.a.id === from.id && p.b.id === to.id) || (p.a.id === to.id && p.b.id === from.id),
  );
  if (!s?.rate) return undefined;
  const rate = s.a.id === from.id ? s.rate : 1 / s.rate;
  return BigInt(Math.round(Number(units) * rate * 10 ** (to.precision - from.precision)));
}
