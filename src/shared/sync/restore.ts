import { getSetting, setSetting } from '@/shared/db/settings';
import { addEconomy, findEconomy } from './engine';
import { getEconomy } from '@/shared/db/economies';

type Place = { id: string; server: string };
export type RestoredTrade = { hashlock: string; economy: string; lock: string };

const read = <T>(key: string): T[] => JSON.parse(getSetting(key) ?? '[]') as T[];
const keep = (key: string, value: unknown[]) => setSetting(key, value.length ? JSON.stringify(value) : '');

/** What a restored backup says this wallet was part of. Each economy is verified from scratch before it is added. */
export function rememberRestored(economies: Place[], trades: RestoredTrade[]) {
  keep('restore-economies', economies);
  keep('restore-trades', trades);
}

/** Adds the economies of a restored backup. One that doesn't answer stays on the list for the next start. */
export async function finishRestore(
  onEach?: (done: number, total: number) => void,
): Promise<{ added: number; waiting: number }> {
  const places = read<Place>('restore-economies');
  const waiting: Place[] = [];
  for (const [i, p] of places.entries()) {
    onEach?.(i, places.length);
    try {
      if (!getEconomy(p.id)) await addEconomy(await findEconomy(p.id, p.server), p.server);
    } catch {
      waiting.push(p);
    }
  }
  keep('restore-economies', waiting);
  return { added: places.length - waiting.length, waiting: waiting.length };
}

/** Open trades from the backup whose economy is here now. The exchange rebuilds each from its lock. */
export function takeRestoredTrades(): { trades: RestoredTrade[]; done: (hashlock: string) => void } {
  return {
    trades: read<RestoredTrade>('restore-trades').filter((t) => getEconomy(t.economy)),
    done: (hashlock) =>
      keep(
        'restore-trades',
        read<RestoredTrade>('restore-trades').filter((t) => t.hashlock !== hashlock),
      ),
  };
}
