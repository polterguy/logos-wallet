import type { PairedTrade, PairSummary } from '@/shared/sync';
import { displayRate } from '@/shared/sync';
import { isoDay } from '@/shared/lib/time';
import { medianRate } from '@/core';

export type Range = '1W' | '1M' | '3M' | 'All';
export const RANGES: { value: Range; label: string }[] = (['1W', '1M', '3M', 'All'] as const).map((r) => ({
  value: r,
  label: r,
}));
const DAYS = { '1W': 7, '1M': 30, '3M': 90, All: Infinity } as const;

export const inRange = (trades: PairedTrade[], range: Range, at: number) =>
  trades.filter((t) => t.time > at - DAYS[range] * 86400);

/** One candle a day: its low, median and high. It opens at the day before's median, so a rise is green. */
export function dailyCandles(pair: PairSummary, trades: PairedTrade[]) {
  const days = new Map<string, PairedTrade[]>();
  for (const t of trades) days.set(isoDay(t.time), [...(days.get(isoDay(t.time)) ?? []), t]);
  let before: number | undefined;
  return [...days.entries()].map(([day, list]) => {
    const rates = list.map((t) => displayRate(Number(t.get) / Number(t.give), pair.a, pair.b));
    const median = displayRate(medianRate(list) as number, pair.a, pair.b);
    const open = before ?? median;
    before = median;
    return {
      day,
      open,
      close: median,
      low: Math.min(...rates, open),
      high: Math.max(...rates, open),
      volume: Number(list.reduce((n, t) => n + t.give, 0n)) / 10 ** pair.a.precision,
    };
  });
}
