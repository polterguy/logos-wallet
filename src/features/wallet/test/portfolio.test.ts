import type { EconomyRow } from '@/shared/db/economies';
import { balanceSeries, type HistoryItem, type PairSummary } from '@/shared/sync';
import { portfolio, usualTransfer } from '../lib/portfolio';

const NOW = 2_000_000_000;
const DAY = 86400;
const economy = (id: string, precision = 2) => ({ id, symbol: id.toUpperCase(), precision }) as EconomyRow;
const item = (change: bigint, time?: number) => ({ change, time }) as HistoryItem;

it('treats money from before the first sync as the starting balance, not as a gain', () => {
  const a = economy('a');
  const series = balanceSeries([item(100000n), item(-500n), item(300n, NOW - DAY)], 99800n, NOW);
  const p = portfolio(
    [{ economy: a, balance: 99800n, series, elder: false, value: 99800n }],
    a,
    [],
    '1W',
    NOW,
  );
  expect(p).toMatchObject({ total: 99800n, change: 300n });
  expect(p.points[0].y).toBe(995);
});

it('starts from the balance left over after a squash removed old entries', () => {
  expect(balanceSeries([item(50n, NOW - 10)], 1050n, NOW)[0].balance).toBe(1050n);
});

it('adds other currencies at their rate, both ways and across precisions, and counts those without one', () => {
  const [a, b, c] = [economy('a'), economy('b', 4), economy('c')];
  const pairs = [{ a, b, rate: 0.5, trades: [], wallets: 2 }] as PairSummary[];
  const hold = (e: EconomyRow, balance: bigint, value?: bigint) => ({
    economy: e,
    balance,
    series: balanceSeries([item(balance)], balance, NOW),
    elder: false,
    value,
  });
  // 5.0000 b at 0.5 b per a is 10.00 a.
  const p = portfolio([hold(a, 1000n, 1000n), hold(b, 50000n, 1000n), hold(c, 700n)], a, pairs, '1M', NOW);
  expect(p).toMatchObject({ total: 2000n, change: 0n, unpriced: 1 });
});

it('needs three transfers before it calls one unusual', () => {
  expect(usualTransfer([100n, 200n])).toBeUndefined();
  expect(usualTransfer([900n, 100n, 200n])).toBe(200n);
});
