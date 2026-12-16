import type { EntryRow } from '@/shared/db/economies';

export type HistoryKind = 'sent' | 'received' | 'trade' | 'mint' | 'joined';
/** One ledger entry as it touched one wallet. */
export type HistoryItem = {
  sequence: number;
  operation: string;
  kind: HistoryKind;
  type: string;
  /** What the balance changed by. */
  change: bigint;
  /** The other wallet, when there is one. */
  other?: string;
  /** Undefined for entries that came with the first download: LOGOS entries carry no signed time. */
  time?: number;
  lock?: string;
  expires?: number;
};

/** Walks the verified entries once and keeps what moved this key's balance. */
export function walletHistory(entries: EntryRow[], key: string): HistoryItem[] {
  const out: HistoryItem[] = [];
  const locks = new Map<string, { sender: string; recipient: string; amount: bigint }>();
  for (const e of entries) {
    const p = JSON.parse(e.payload) as Record<string, string>;
    const add = (kind: HistoryKind, change: bigint, more: Partial<HistoryItem> = {}) =>
      out.push({
        sequence: e.sequence,
        operation: e.operation,
        kind,
        type: e.type,
        change,
        time: e.seen_at || undefined,
        ...more,
      });
    switch (e.type) {
      case 'genesis':
        if (p.founder === key) add('mint', BigInt(p.initial_supply));
        break;
      case 'wallet.create':
        if (p.key === key) add('joined', 0n);
        break;
      case 'transfer':
        if (p.sender === key) add('sent', -BigInt(p.amount), { other: p.recipient });
        else if (p.recipient === key) add('received', BigInt(p.amount), { other: p.sender });
        break;
      case 'mint':
        if (p.recipient === key) add('mint', BigInt(p.amount), { other: p.proposer });
        break;
      case 'exchange.lock':
        locks.set(e.operation, { sender: p.sender, recipient: p.recipient, amount: BigInt(p.amount) });
        if (p.sender === key)
          add('trade', -BigInt(p.amount), {
            other: p.recipient,
            lock: e.operation,
            expires: Number(p.expires),
          });
        break;
      case 'exchange.claim':
      case 'exchange.refund': {
        const l = locks.get(p.lock);
        const claim = e.type === 'exchange.claim';
        if (l && (claim ? l.recipient : l.sender) === key)
          add('trade', l.amount, { other: claim ? l.sender : l.recipient, lock: p.lock });
        break;
      }
    }
  }
  return out;
}

export type BalancePoint = { time: number; balance: bigint };

/**
 * The balance over time. An entry with no time of its own takes the next known one, so a chart never claims something
 * happened later than it did.
 */
export function balanceSeries(items: HistoryItem[], balance: bigint, now: number): BalancePoint[] {
  const timed: BalancePoint[] = [];
  // After a squash the first entries are gone, so count back from the verified balance instead of up from zero.
  let running = balance - items.reduce((sum, i) => sum + i.change, 0n);
  let next = now;
  const times = new Array<number>(items.length);
  for (let i = items.length - 1; i >= 0; i--) times[i] = next = Math.min(items[i].time ?? next, next);
  items.forEach((item, i) => {
    running += item.change;
    timed.push({ time: times[i], balance: running });
  });
  timed.push({ time: now, balance });
  return timed;
}

/** The balance at a moment, from a series in time order. */
export function balanceAt(series: BalancePoint[], time: number): bigint {
  let value = 0n;
  for (const p of series) {
    if (p.time > time) break;
    value = p.balance;
  }
  return value;
}
