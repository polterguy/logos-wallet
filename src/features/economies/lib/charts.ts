import type { EntryRow } from '@/shared/db/economies';

/** Supply after each change, by entry number: the ledger's own order, since mints carry no time. */
export function supplySteps(entries: EntryRow[], precision: number) {
  const points: { x: number; y: number }[] = [];
  const mints: number[] = [];
  let supply = 0n;
  let minted = 0n;
  const scale = 10 ** precision;
  for (const e of entries) {
    if (e.type !== 'genesis' && e.type !== 'mint') continue;
    const p = JSON.parse(e.payload) as { initial_supply?: string; amount?: string };
    supply += BigInt(p.initial_supply ?? p.amount ?? '0');
    if (e.type === 'mint') {
      mints.push(points.length);
      minted += BigInt(p.amount ?? '0');
    }
    points.push({ x: e.sequence, y: Number(supply) / scale });
  }
  const last = entries.at(-1)?.sequence ?? 0;
  if (points.length && last > points[points.length - 1].x)
    points.push({ x: last, y: points[points.length - 1].y });
  return { points, mints, minted };
}

/** Transfers this phone saw on each of the last `days` days, oldest first. */
export function transfersPerDay(entries: EntryRow[], now: number, days = 30): number[] {
  const out = new Array<number>(days).fill(0);
  for (const e of entries) {
    if (e.type !== 'transfer' || !e.seen_at) continue;
    const back = Math.floor((now - e.seen_at) / 86400);
    if (back >= 0 && back < days) out[days - 1 - back]++;
  }
  return out;
}
