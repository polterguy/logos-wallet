import { queryClient } from '@/shared/api/query-client';
import { now } from '@/shared/lib/time';
import { database } from './database';

/**
 * preparing  the secret or lock is being made
 * waiting    my lock is in place; the other side has not acted yet
 * claimable  I can claim now
 * complete, refunded, one_sided, declined: finished
 */
export type TradeStatus =
  'preparing' | 'waiting' | 'claimable' | 'complete' | 'refunded' | 'one_sided' | 'declined';
export type Watch = { server: string; id: string };
export type TradeRow = {
  hashlock: string;
  deal: string;
  role: 'maker' | 'taker';
  my_lock: string | null;
  their_lock: string | null;
  my_economy: string;
  their_economy: string;
  status: TradeStatus;
  relay_watches: string;
  created: number;
  updated: number;
};

export const OPEN: TradeStatus[] = ['preparing', 'waiting', 'claimable'];
export const isOpen = (t: Pick<TradeRow, 'status'>) => OPEN.includes(t.status);

export const listTrades = () => database().getAllSync<TradeRow>('select * from trades order by created desc');
export const getTrade = (hashlock: string) =>
  database().getFirstSync<TradeRow>('select * from trades where hashlock = ?', [hashlock]) ?? undefined;

const changed = () => void queryClient.invalidateQueries({ queryKey: ['db', 'trades'] });

export function insertTrade(t: Omit<TradeRow, 'created' | 'updated' | 'relay_watches'>) {
  const at = now();
  database().runSync(
    'insert into trades (hashlock, deal, role, my_lock, their_lock, my_economy, their_economy, status, created, updated) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [t.hashlock, t.deal, t.role, t.my_lock, t.their_lock, t.my_economy, t.their_economy, t.status, at, at],
  );
  changed();
}

export function updateTrade(
  hashlock: string,
  patch: Partial<Pick<TradeRow, 'deal' | 'my_lock' | 'their_lock' | 'status' | 'relay_watches'>>,
) {
  const keys = Object.keys(patch) as (keyof typeof patch)[];
  if (!keys.length) return;
  database().runSync(
    `update trades set ${keys.map((k) => `${k} = ?`).join(', ')}, updated = ? where hashlock = ?`,
    [...keys.map((k) => patch[k] ?? null), now(), hashlock],
  );
  changed();
}

export function deleteTrade(hashlock: string) {
  database().runSync('delete from trades where hashlock = ?', [hashlock]);
  changed();
}
