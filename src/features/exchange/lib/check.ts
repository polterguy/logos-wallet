import { checkCounterLock, formatAmount, type Deal } from '@/core';
import { coreLock, logos, type ServerLock } from '@/shared/api/logos';
import type { EconomyRow } from '@/shared/db/economies';
import { hostOf } from '@/shared/lib/format';
import type { DealLink } from '@/shared/lib/deal';
import { clock, duration, now, serverNow } from '@/shared/lib/time';
import { syncEconomy, verifiedState } from '@/shared/sync';
import { getEconomy } from '@/shared/db/economies';

export type Role = 'maker' | 'taker';
export type Line = { ok: boolean; text: string };
export type LockReport = { ok: boolean; lines: Line[]; lock?: ServerLock; pendingMint: boolean };

/** Seconds kept free to act before the other lock expires. */
const SAFETY = 900;

/** The deal as this side sees it: what the other lock must be, and what this side locks. */
export function sides(d: DealLink, role: Role) {
  const maker = role === 'maker';
  return {
    mine: {
      economy: maker ? d.give_economy : d.get_economy,
      home: maker ? d.give_home : d.get_home,
      amount: maker ? d.give_amount : d.get_amount,
    },
    theirs: {
      economy: maker ? d.get_economy : d.give_economy,
      home: maker ? d.get_home : d.give_home,
      amount: maker ? d.get_amount : d.give_amount,
    },
    me: maker ? d.maker : d.taker,
    other: maker ? d.taker : d.maker,
  };
}

/** A mint proposal that could still pass would change what the other currency is worth while the locks are open. */
export async function hasPendingMint(home: string): Promise<boolean> {
  for (let offset = 0; ; offset += 100) {
    const page = await logos.proposals(home, 'pending', { offset, limit: 100 });
    if (page.some((p) => p.type === 'mint' && Number(p.expires) > now())) return true;
    if (page.length < 100) return false;
  }
}

/**
 * Every check of SPEC 2.8 on the other side's lock. The core decides; the lines only say it in plain words. The lock has
 * to be in the ledger this phone verified as well as in the server's answer.
 */
export async function checkTheirLock(d: DealLink, role: Role, myExpires?: string): Promise<LockReport> {
  const { mine, theirs, me } = sides(d, role);
  await syncEconomy(theirs.economy);
  await syncEconomy(mine.economy);
  const economy = getEconomy(theirs.economy) as EconomyRow;
  const my = getEconomy(mine.economy) as EconomyRow;
  // The latest of the clocks that matter, so a phone running slow never thinks there is more time left than there is.
  const at = Math.max(now(), serverNow(economy.home) ?? 0, serverNow(my.home) ?? 0);
  const found = await logos.locks(
    economy.home,
    role === 'taker' ? { id: d.maker_lock } : { hashlock: d.hashlock, wallet: me },
  );
  const pendingMint = await hasPendingMint(economy.home);
  const candidates = found.filter(
    (l) => l.hashlock === d.hashlock && (role === 'taker' ? l.id === d.maker_lock : l.recipient === me),
  );
  const reports = candidates.map((lock) =>
    report(lock, d, role, myExpires, { economy, my, at, pendingMint }),
  );
  return (
    reports.find((r) => r.ok) ??
    reports[0] ?? {
      ok: false,
      pendingMint,
      lines: [
        {
          ok: false,
          text: role === 'taker' ? `Their lock isn't on ${hostOf(economy.home)}` : 'They have not locked yet',
        },
      ],
    }
  );
}

type Context = { economy: EconomyRow; my: EconomyRow; at: number; pendingMint: boolean };

export function report(
  lock: ServerLock,
  d: DealLink,
  role: Role,
  myExpires: string | undefined,
  c: Context,
): LockReport {
  const { mine, theirs, me } = sides(d, role);
  const latest = role === 'maker' ? d.taker_expires_max : d.maker_expires;
  // The maker accepts any expiry up to the agreed latest one. The taker's deal names the exact time.
  const otherExpires = role === 'maker' && Number(lock.expires) <= Number(latest) ? lock.expires : latest;
  const deal: Deal = {
    otherEconomy: theirs.economy,
    otherHome: theirs.home,
    myEconomy: mine.economy,
    myHome: mine.home,
    otherAmount: theirs.amount,
    otherRecipient: me,
    myAmount: mine.amount,
    hashlock: d.hashlock,
    otherExpires,
    myExpires,
    claimsFirst: role === 'maker',
    safetySeconds: SAFETY,
  };
  const core = checkCounterLock(coreLock(lock), deal, {
    servedBy: c.economy.home,
    servedEconomy: c.economy.id,
    now: c.at,
    pendingMint: c.pendingMint,
  });
  const money = (v: string, e: EconomyRow) => `${formatAmount(v, e.precision)} ${e.symbol}`;
  const verified = verifiedState(c.economy.id)?.locks.get(lock.id);
  const inLedger =
    !!verified &&
    verified.amount === lock.amount &&
    verified.recipient === lock.recipient &&
    verified.expires === lock.expires &&
    verified.hashlock === lock.hashlock;
  const open = lock.status === 'locked';
  const left = Number(lock.expires) - c.at;
  const inTime =
    role === 'maker'
      ? left >= SAFETY && lock.expires === otherExpires
      : lock.expires === otherExpires &&
        (!myExpires ||
          (Number(lock.expires) - Number(myExpires) >= 3600 && Number(myExpires) - c.at >= SAFETY));
  const lines: Line[] = [
    {
      ok: c.economy.home === theirs.home,
      text:
        c.economy.home === theirs.home
          ? `Read from ${c.economy.name}'s home server`
          : `${hostOf(theirs.home)} is not ${c.economy.name}'s home`,
    },
    {
      ok: open && inLedger,
      text: !open
        ? `The lock was already ${lock.status}`
        : inLedger
          ? 'Open, and in the ledger your phone verified'
          : "It isn't in the ledger your phone verified",
    },
    {
      ok: lock.amount === theirs.amount && lock.recipient === me,
      text:
        lock.recipient !== me
          ? 'It pays a different wallet'
          : lock.amount === theirs.amount
            ? `Pays ${money(lock.amount, c.economy)} to your wallet`
            : `It pays ${money(lock.amount, c.economy)}, not the ${money(theirs.amount, c.economy)} agreed`,
    },
    {
      ok: lock.hashlock === d.hashlock,
      text: lock.hashlock === d.hashlock ? 'Same hashlock as the deal' : 'It uses a different hashlock',
    },
    {
      ok: inTime,
      text:
        left <= 0
          ? 'It has expired'
          : inTime
            ? `Expires ${clock(Number(lock.expires))}, in ${duration(left)}`
            : lock.expires !== otherExpires
              ? 'It expires at a different time than agreed'
              : 'There is too little time left to trade safely',
    },
    {
      ok:
        lock.counter_amount === mine.amount &&
        lock.counter_economy === mine.economy &&
        lock.counter_server === mine.home &&
        c.my.home === mine.home,
      text:
        lock.counter_economy !== mine.economy || lock.counter_server !== mine.home || c.my.home !== mine.home
          ? 'It names a different economy or server for your half'
          : lock.counter_amount === mine.amount
            ? `Expects ${money(mine.amount, c.my)} from you, as agreed`
            : `It expects ${money(lock.counter_amount, c.my)} from you, not the ${money(mine.amount, c.my)} agreed`,
    },
    {
      ok: !c.pendingMint,
      text: c.pendingMint
        ? `${c.economy.name} has a pending mint proposal`
        : `${c.economy.name} has no pending mint`,
    },
  ];
  const ok = core.ok && lines.every((l) => l.ok);
  // Never hide a reason the core gave, even if no line above covers it.
  if (!core.ok && lines.every((l) => l.ok)) lines.push(...core.problems.map((text) => ({ ok: false, text })));
  return { ok, lines, lock, pendingMint: c.pendingMint };
}
