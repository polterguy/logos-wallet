import { sha256 } from './canonical';
import { toHex } from './encoding';
import type { Lock } from './ledger';

/** 32 random bytes as 64 lowercase hex characters, and its hashlock (AGENTS.md, SPEC 2.6). */
export function createSecret(): { secret: string; hashlock: string } {
  const secret = toHex(randomBytes(32));
  return { secret, hashlock: sha256(secret) };
}

function randomBytes(n: number): Uint8Array {
  const out = new Uint8Array(n);
  globalThis.crypto.getRandomValues(out);
  return out;
}

export const hashlockOf = (secret: string): string => sha256(secret);

export const MAX_LOCK_SECONDS = 86400;
/** The second lock should expire at least an hour before the first (SPEC 2.8). */
export const EXPIRY_GAP_SECONDS = 3600;

export type Deal = {
  /** The economy the other lock is in, from a trusted source, and its home server. */
  otherEconomy: string; otherHome: string;
  /** The economy this client locks (or locked) in, and its home. */
  myEconomy: string; myHome: string;
  /** What the other lock must pay, and to whom. */
  otherAmount: string; otherRecipient: string;
  /** What this client locks in its own economy. */
  myAmount: string;
  hashlock: string;
  otherExpires: string;
  /** For the second locker: its own expiry. For the first: undefined. */
  myExpires?: string;
  /** True when this client claims first (it holds the secret). */
  claimsFirst: boolean;
  /** Seconds this client needs to safely act before the other lock expires. */
  safetySeconds?: number;
};

export type LockCheck = { ok: boolean; problems: string[] };

/**
 * SPEC 2.8: the checks a client MUST make on the other party's lock before locking second, or before
 * claiming first. `servedBy` is the server the lock was read from, `status` its status there, and
 * `pendingMint` whether the other economy has a pending mint proposal.
 */
export function checkCounterLock(
  lock: Lock & { status?: string }, deal: Deal,
  ctx: { servedBy: string; servedEconomy: string; now: number; pendingMint: boolean },
): LockCheck {
  const problems: string[] = [];
  const p = (ok: boolean, m: string) => { if (!ok) problems.push(m); };
  p(ctx.servedEconomy === deal.otherEconomy, 'The server does not serve the economy you agreed on.');
  p(ctx.servedBy === deal.otherHome, 'This server is not the economy\'s home, so its locks are worthless.');
  p((lock.status ?? 'locked') === 'locked', `The lock is ${lock.status}, not open.`);
  p(lock.amount === deal.otherAmount, `The lock is for ${lock.amount}, not the agreed ${deal.otherAmount}.`);
  p(lock.recipient === deal.otherRecipient, 'The lock pays a different wallet.');
  p(lock.hashlock === deal.hashlock, 'The lock uses a different hashlock.');
  p(lock.expires === deal.otherExpires, 'The lock expires at a different time than agreed.');
  p(lock.counter_economy === deal.myEconomy, 'The lock names a different economy for your half.');
  p(lock.counter_server === deal.myHome, 'The lock names a different server for your half.');
  p(lock.counter_amount === deal.myAmount, 'The lock expects a different amount from you.');
  p(!ctx.pendingMint, 'The other economy has a pending mint proposal.');
  const otherExp = Number(lock.expires);
  const safety = deal.safetySeconds ?? 900;
  if (deal.claimsFirst) {
    p(otherExp - ctx.now >= safety, 'The lock expires too soon to claim it safely.');
  } else if (deal.myExpires) {
    p(otherExp - Number(deal.myExpires) >= EXPIRY_GAP_SECONDS, 'Your lock must expire at least an hour before theirs.');
    p(Number(deal.myExpires) - ctx.now >= safety, 'Your lock would expire too soon.');
  }
  return { ok: problems.length === 0, problems };
}

/** A completed trade: two claimed locks that name each other (SPEC 2.8, Pairing). */
export function isPair(a: Lock & { status?: string }, aEconomy: string, aHome: string,
  b: Lock & { status?: string }, bEconomy: string, bHome: string): boolean {
  return a.hashlock === b.hashlock && a.status === 'claimed' && b.status === 'claimed'
    && a.counter_economy === bEconomy && a.counter_server === bHome && a.counter_amount === b.amount
    && b.counter_economy === aEconomy && b.counter_server === aHome && b.counter_amount === a.amount;
}

/** Median rate (counter per unit) across pairs, weighting nothing; caller filters by distinct wallets. */
export function medianRate(pairs: { give: bigint; get: bigint }[]): number | undefined {
  if (!pairs.length) return undefined;
  const r = pairs.map((x) => Number(x.get) / Number(x.give)).sort((a, b) => a - b);
  const m = Math.floor(r.length / 2);
  return r.length % 2 ? r[m] : (r[m - 1] + r[m]) / 2;
}
