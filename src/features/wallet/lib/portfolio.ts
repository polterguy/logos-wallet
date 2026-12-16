import type { EconomyRow } from '@/shared/db/economies';
import { balanceAt, convert, type BalancePoint, type PairSummary } from '@/shared/sync';

export type Range = '1D' | '1W' | '1M' | '1Y' | 'All';
export const RANGES: { value: Range; label: string }[] = (['1D', '1W', '1M', '1Y', 'All'] as const).map(
  (r) => ({ value: r, label: r }),
);
export const RANGE_WORDS: Record<Range, string> = {
  '1D': 'today',
  '1W': 'this week',
  '1M': 'this month',
  '1Y': 'this year',
  All: 'since you joined',
};
const SECONDS: Record<Exclude<Range, 'All'>, number> = {
  '1D': 86400,
  '1W': 7 * 86400,
  '1M': 30 * 86400,
  '1Y': 365 * 86400,
};
const POINTS = 48;

export type Holding = {
  economy: EconomyRow;
  balance: bigint;
  series: BalancePoint[];
  elder: boolean;
  /** In the currency the person picked. */ value?: bigint;
};

export function startOf(range: Range, holdings: Holding[], now: number): number {
  if (range !== 'All') return now - SECONDS[range];
  const first = holdings.flatMap((h) =>
    h.series
      .map((p) => p.time)
      .filter((t) => t > 0)
      .slice(0, 1),
  );
  return Math.min(now - 86400, ...first);
}

/** What the person held at each moment, at today's median rates. Economies without a rate are left out, and counted. */
export function portfolio(
  holdings: Holding[],
  home: EconomyRow,
  pairs: PairSummary[],
  range: Range,
  now: number,
) {
  const priced = holdings.filter((h) => h.value !== undefined);
  const start = startOf(range, holdings, now);
  const at = (time: number) =>
    priced.reduce((sum, h) => sum + (convert(balanceAt(h.series, time), h.economy, home, pairs) ?? 0n), 0n);
  const scale = 10 ** home.precision;
  const points = Array.from({ length: POINTS + 1 }, (_, i) => {
    const time = start + ((now - start) * i) / POINTS;
    return { x: time, y: Number(at(time)) / scale };
  });
  const total = priced.reduce((sum, h) => sum + (h.value ?? 0n), 0n);
  const change = total - at(start);
  const before = total - change;
  return {
    total,
    change,
    ratio: before > 0n ? Number(change) / Number(before) : undefined,
    points,
    unpriced: holdings.length - priced.length,
  };
}

/** The middle of the amounts sent before, or undefined with too few to compare with. */
export function usualTransfer(sent: bigint[]): bigint | undefined {
  if (sent.length < 3) return undefined;
  const sorted = [...sent].sort((a, b) => (a < b ? -1 : 1));
  return sorted[Math.floor(sorted.length / 2)];
}
