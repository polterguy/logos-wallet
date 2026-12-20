import { createSecret, payloads } from '@/core';
import { logos } from '@/shared/api/logos';
import { getEconomy, listEconomies, listEntries, type EconomyRow } from '@/shared/db/economies';
import {
  deleteTrade,
  getTrade,
  insertTrade,
  isOpen,
  listTrades,
  updateTrade,
  type TradeRow,
  type TradeStatus,
  type Watch,
} from '@/shared/db/trades';
import { deleteSecret, getPublicKey, hasSecret, readSecret, saveSecret } from '@/shared/keys';
import { dealJson, encodeDeal, type DealLink } from '@/shared/lib/deal';
import { earn } from '@/shared/lib/progress';
import { now, serverNow } from '@/shared/lib/time';
import {
  locksFrom,
  certainlyNotSent,
  settle,
  submit,
  syncEconomy,
  takeRestoredTrades,
  verifiedState,
  walletIn,
  type LedgerLock,
} from '@/shared/sync';
import { checkTheirLock, hasPendingMint, sides, type LockReport } from './check';

export const dealOf = (t: Pick<TradeRow, 'deal'>) => JSON.parse(t.deal) as DealLink;

export type Draft = { deal: DealLink; built: ReturnType<typeof payloads.lock>; backedUp: boolean };
export type DealTerms = {
  give: EconomyRow;
  get: EconomyRow;
  giveAmount: string;
  getAmount: string;
  other: string;
  expires: number;
};

const need = (ok: unknown, message: string) => {
  if (!ok) throw new Error(message);
};

/**
 * Maker step 1: everything up to the signature. The secret is made, saved in secure storage and added to the backup
 * before there is anything to sign, and only its hashlock leaves this function.
 */
export async function prepareDeal(t: DealTerms): Promise<Draft> {
  const me = getPublicKey() as string;
  await syncEconomy(t.give.id);
  await syncEconomy(t.get.id);
  const [give, get] = [getEconomy(t.give.id) as EconomyRow, getEconomy(t.get.id) as EconomyRow];
  const [giveState, getState] = [verifiedState(give.id), verifiedState(get.id)];
  const mine = walletIn(giveState);
  need(mine.registered, `Register in ${give.name} first.`);
  need(getState?.wallets.has(me), `Register in ${get.name} first, so you can be paid there.`);
  need(
    giveState?.wallets.has(t.other),
    `They aren't registered in ${give.name}, so they can't be paid there.`,
  );
  need(getState?.wallets.has(t.other), `They aren't registered in ${get.name}, so they can't lock there.`);
  need(BigInt(t.giveAmount) <= mine.balance, `You don't have that much ${give.symbol}.`);
  need(
    !(await hasPendingMint(get.home)),
    `${get.name} has a pending mint proposal. Wait until the vote ends.`,
  );

  const { secret, hashlock } = createSecret();
  const built = payloads.lock({
    economy: give.id,
    sender: me,
    recipient: t.other,
    amount: t.giveAmount,
    nonce: (mine.nonce + 1n).toString(),
    hashlock,
    expires: String(t.expires),
    counter_economy: get.id,
    counter_server: get.home,
    counter_amount: t.getAmount,
  });
  const deal: DealLink = {
    v: '1',
    give_economy: give.id,
    give_home: give.home,
    give_amount: t.giveAmount,
    get_economy: get.id,
    get_home: get.home,
    get_amount: t.getAmount,
    maker: me,
    taker: t.other,
    maker_expires: String(t.expires),
    taker_expires_max: String(t.expires - 3600),
    hashlock,
    maker_lock: built.id,
  };
  encodeDeal(deal);
  const { backedUp } = await saveSecret({ hashlock, secret, economy: give.id, lock: built.id });
  return { deal, built, backedUp };
}

export const dropDraft = (d: Draft) =>
  getTrade(d.deal.hashlock) ? undefined : void deleteSecret(d.deal.hashlock);

/** Runs a lock and keeps the trade row honest: it exists before the signature, and goes only if nothing was locked. */
async function lockWith(row: Parameters<typeof insertTrade>[0], built: Draft['built'], prompt: string) {
  insertTrade(row);
  try {
    const done = await submit(row.my_economy, 'locks', built, prompt);
    updateTrade(row.hashlock, { status: 'waiting' });
    return done;
  } catch (e) {
    // Anything short of a clear no keeps the row: the next sync finds out whether the lock landed.
    if (certainlyNotSent(e)) deleteTrade(row.hashlock);
    throw e;
  }
}

/** Maker step 2: lock first. */
export const lockFirst = (d: Draft) =>
  lockWith(
    {
      hashlock: d.deal.hashlock,
      deal: dealJson(d.deal),
      role: 'maker',
      my_lock: d.built.id,
      their_lock: null,
      my_economy: d.deal.give_economy,
      their_economy: d.deal.get_economy,
      status: 'preparing',
    },
    d.built,
    'Lock your half',
  );

/** Taker step 2: only after their lock passes again, right now, for the exact expiry about to be signed. */
export async function prepareSecondLock(
  deal: DealLink,
): Promise<{ built: Draft['built']; report: LockReport }> {
  const me = getPublicKey() as string;
  need(deal.taker === me, 'This deal is for another wallet.');
  const expires = deal.taker_expires_max;
  const report = await checkTheirLock(deal, 'taker', expires);
  need(report.ok, report.lines.find((l) => !l.ok)?.text ?? "Their lock didn't pass every check.");
  const mine = walletIn(verifiedState(deal.get_economy));
  const economy = getEconomy(deal.get_economy) as EconomyRow;
  need(mine.registered, `Register in ${economy.name} first.`);
  need(
    verifiedState(deal.get_economy)?.wallets.has(deal.maker),
    `They aren't registered in ${economy.name}.`,
  );
  need(BigInt(deal.get_amount) <= mine.balance, `You don't have that much ${economy.symbol}.`);
  const built = payloads.lock({
    economy: deal.get_economy,
    sender: me,
    recipient: deal.maker,
    amount: deal.get_amount,
    nonce: (mine.nonce + 1n).toString(),
    hashlock: deal.hashlock,
    expires,
    counter_economy: deal.give_economy,
    counter_server: deal.give_home,
    counter_amount: deal.give_amount,
  });
  return { built, report };
}

export async function lockSecond(deal: DealLink, built: Draft['built']) {
  const done = await lockWith(
    {
      hashlock: deal.hashlock,
      deal: dealJson(deal),
      role: 'taker',
      my_lock: built.id,
      their_lock: deal.maker_lock,
      my_economy: deal.get_economy,
      their_economy: deal.give_economy,
      status: 'preparing',
    },
    built,
    'Lock your half',
  );
  await registerWatches(getTrade(deal.hashlock) as TradeRow);
  return done;
}

/** Taker step 3: both homes' relays, so either can finish the trade while this phone is off (frontend.md 4.4). */
export async function registerWatches(t: TradeRow): Promise<Watch[]> {
  if (t.role !== 'taker' || !t.my_lock || !t.their_lock) return [];
  const deal = dealOf(t);
  const have = JSON.parse(t.relay_watches) as Watch[];
  const request = {
    watch_server: deal.get_home,
    watch_lock: t.my_lock,
    claim_server: deal.give_home,
    claim_lock: t.their_lock,
  };
  for (const relay of [deal.give_home, deal.get_home]) {
    if (have.some((w) => w.server === relay)) continue;
    try {
      have.push({ server: relay, id: (await logos.registerWatch(relay, request)).id });
    } catch {
      // A relay is only a backup. The next pass tries again.
    }
  }
  updateTrade(t.hashlock, { relay_watches: JSON.stringify(have) });
  return have;
}

export type Locks = { mine?: LedgerLock; theirs?: LedgerLock };
/** Both halves, as they are in the two ledgers this phone verified. */
export function locksOf(t: TradeRow): Locks {
  const { me } = sides(dealOf(t), t.role);
  return {
    mine: locksFrom(listEntries(t.my_economy)).find((l) => l.id === t.my_lock),
    theirs: locksFrom(listEntries(t.their_economy)).find(
      (l) => l.hashlock === t.hashlock && l.recipient === me && (!t.their_lock || l.id === t.their_lock),
    ),
  };
}

const REFUND_ROOM = 20;

export type Next = { status: TradeStatus; act?: 'claim-theirs' | 'claim-mine-for-them' | 'refund-mine' };
/** Now on the clock of the server holding each lock; undefined until that server answered (shared/lib/time). */
export type Clocks = { mine?: number; theirs?: number };

/**
 * Where a trade stands, from both ledgers alone (frontend.md 8.4). `act` is a step anybody can take, so it needs no key.
 * The one step that does, the maker's first claim, is `claimable` without an `act`.
 */
export function nextStep(
  role: TradeRow['role'],
  { mine, theirs }: Locks,
  clocks: Clocks,
  theirsPasses: boolean,
): Next {
  if (!mine) return { status: 'preparing' };
  const open = (l?: LedgerLock) => l?.status === 'locked';
  // Expired only by the clock of the server that decides. Unknown means still worth trying: that server says no if not.
  const live = (l: LedgerLock | undefined, at: number | undefined) =>
    open(l) && (at === undefined || Number(l?.expires) > at);
  if (mine.status === 'refunded') return { status: theirs?.status === 'claimed' ? 'one_sided' : 'refunded' };
  if (mine.status === 'claimed') {
    if (theirs?.status === 'claimed') return { status: 'complete' };
    // The secret is public, so my half of the other lock can be collected by anyone, for me.
    if (live(theirs, clocks.theirs)) return { status: 'claimable', act: 'claim-theirs' };
    return { status: 'one_sided' };
  }
  // My lock is still open from here on.
  if (theirs?.status === 'claimed') {
    // I was paid, so the other side gets theirs at once. After expiry the server only allows a refund.
    if (live(mine, clocks.mine)) return { status: 'waiting', act: 'claim-mine-for-them' };
  }
  // Leave the server's clock a little room, as the Date header is only to the second.
  if (clocks.mine !== undefined && Number(mine.expires) + REFUND_ROOM <= clocks.mine)
    return { status: 'waiting', act: 'refund-mine' };
  if (role === 'maker' && live(theirs, clocks.theirs) && theirsPasses) return { status: 'claimable' };
  return { status: 'waiting' };
}

const clockOf = (economy: string) => {
  const row = getEconomy(economy);
  return row ? serverNow(row.home) : undefined;
};

const busy = new Map<string, Promise<TradeStatus>>();
/** Moves one trade as far as it can go without a key. Two callers at once share one run. */
export function advance(hashlock: string): Promise<TradeStatus> {
  const current = busy.get(hashlock);
  if (current) return current;
  const run = step(hashlock).finally(() => busy.delete(hashlock));
  busy.set(hashlock, run);
  return run;
}

async function step(hashlock: string): Promise<TradeStatus> {
  let t = getTrade(hashlock);
  if (!t || !isOpen(t)) return t?.status ?? 'declined';
  // Taken before the sync: a lock the server accepted by then is in what the sync reads.
  const beforeSync = clockOf(t.my_economy);
  // One server may be down while the other needs us, so each sync stands alone.
  const results = await Promise.allSettled([syncEconomy(t.my_economy), syncEconomy(t.their_economy)]);
  const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');

  for (let i = 0; i < 4; i++) {
    const locks = locksOf(t);
    const deal = dealOf(t);
    if (!locks.mine) {
      if (failed) throw failed.reason;
      // The lock never landed, and can't any more: the server refuses a lock it receives after its expiry (SPEC 2.6),
      // and its own clock had passed that before the ledger was read.
      if (
        t.status === 'preparing' &&
        beforeSync !== undefined &&
        Number(t.role === 'maker' ? deal.maker_expires : deal.taker_expires_max) < beforeSync
      ) {
        updateTrade(hashlock, { status: 'declined' });
        return 'declined';
      }
      return t.status;
    }
    let passes = false;
    if (t.role === 'maker' && locks.mine.status === 'locked' && locks.theirs?.status === 'locked') {
      const report = await checkTheirLock(deal, 'maker').catch(() => undefined);
      passes = !!report?.ok;
      if (passes && report?.lock && report.lock.id !== t.their_lock)
        updateTrade(hashlock, { their_lock: report.lock.id });
    }
    const next = nextStep(
      t.role,
      locks,
      { mine: clockOf(t.my_economy), theirs: clockOf(t.their_economy) },
      passes,
    );
    if (next.status !== t.status) updateTrade(hashlock, { status: next.status });
    t = getTrade(hashlock) as TradeRow;
    if (!next.act) {
      if (t.role === 'taker' && t.status === 'waiting' && (JSON.parse(t.relay_watches) as Watch[]).length < 2)
        await registerWatches(t);
      break;
    }
    const secret = locks.mine.secret ?? locks.theirs?.secret;
    if (next.act === 'refund-mine') await settle(t.my_economy, 'refunds', locks.mine.id);
    else if (next.act === 'claim-theirs' && locks.theirs)
      await settleOnce(t.their_economy, locks.theirs.id, secret);
    else if (next.act === 'claim-mine-for-them') await settleOnce(t.my_economy, locks.mine.id, secret);
  }
  if (t.status === 'complete') celebrate();
  if (failed && isOpen(t)) throw failed.reason;
  return t.status;
}

/** A relay or the other person may claim first. That is success, not an error. */
async function settleOnce(economy: string, lock: string, secret: string | undefined) {
  if (!secret) return;
  try {
    await settle(economy, 'claims', lock, secret);
  } catch (e) {
    await syncEconomy(economy);
    if (locksFrom(listEntries(economy)).find((l) => l.id === lock)?.status !== 'claimed') throw e;
  }
}

/** Maker steps 4 and 5: check once more, publish the secret on their side, then at once pay them on mine. */
export async function claimAsMaker(hashlock: string): Promise<{ status: TradeStatus }> {
  const t = getTrade(hashlock);
  if (!t || t.role !== 'maker') throw new Error('That trade is not on this phone');
  const deal = dealOf(t);
  const report = await checkTheirLock(deal, 'maker');
  need(
    report.ok && report.lock,
    report.lines.find((l) => !l.ok)?.text ?? "Their lock didn't pass every check.",
  );
  const lock = (report.lock as { id: string }).id;
  updateTrade(hashlock, { their_lock: lock });
  const secret = await readSecret(hashlock, 'Claim your half of the trade');
  await settleOnce(t.their_economy, lock, secret);
  // The secret is public now, so the rest needs no key: advance() claims my lock for the other side.
  return { status: await advance(hashlock).catch(() => getTrade(hashlock)?.status ?? t.status) };
}

function celebrate() {
  earn('first-trade');
  const pairs = new Set(
    listTrades()
      .filter((t) => t.status === 'complete')
      .map((t) => [t.my_economy, t.their_economy].sort().join()),
  );
  if (pairs.size >= 3) earn('bridge-builder');
}

const WEEK = 7 * 86400;
/** Every open trade, then housekeeping. Runs at start, when the app comes back, and in the background. */
export async function advanceAll(): Promise<{ changed: { hashlock: string; status: TradeStatus }[] }> {
  recoverTrades();
  adoptStrayLocks();
  const changed: { hashlock: string; status: TradeStatus }[] = [];
  for (const t of listTrades()) {
    if (isOpen(t)) {
      const status = await advance(t.hashlock).catch(() => t.status);
      if (status !== t.status) changed.push({ hashlock: t.hashlock, status });
    } else if (t.status !== 'one_sided' && hasSecret(t.hashlock) && now() - t.updated > WEEK)
      await deleteSecret(t.hashlock);
  }
  return { changed };
}

/**
 * The safety net: a lock of mine still open in a ledger this phone verified, that no trade follows, gets a trade again,
 * so it is claimed or refunded. However the trade was lost (a refusal that wasn't, a crash, a cleared row), the money
 * never stays locked unnoticed. Without the secret it can still be refunded, or claimed once the other side publishes it.
 */
export function adoptStrayLocks() {
  const me = getPublicKey();
  if (!me) return;
  const followed = new Set(listTrades().flatMap((t) => [t.hashlock, t.my_lock]));
  for (const economy of listEconomies()) {
    const state = verifiedState(economy.id);
    for (const lock of state?.locks.values() ?? []) {
      if (lock.sender !== me || followed.has(lock.id) || followed.has(lock.hashlock)) continue;
      const maker = hasSecret(lock.hashlock);
      const deal: DealLink = maker
        ? {
            v: '1',
            give_economy: economy.id,
            give_home: economy.home,
            give_amount: lock.amount,
            get_economy: lock.counter_economy,
            get_home: lock.counter_server,
            get_amount: lock.counter_amount,
            maker: me,
            taker: lock.recipient,
            maker_expires: lock.expires,
            taker_expires_max: String(Number(lock.expires) - 3600),
            hashlock: lock.hashlock,
            maker_lock: lock.id,
          }
        : {
            v: '1',
            give_economy: lock.counter_economy,
            give_home: lock.counter_server,
            give_amount: lock.counter_amount,
            get_economy: economy.id,
            get_home: economy.home,
            get_amount: lock.amount,
            maker: lock.recipient,
            taker: me,
            maker_expires: String(Number(lock.expires) + 3600),
            taker_expires_max: lock.expires,
            hashlock: lock.hashlock,
            maker_lock: '',
          };
      insertTrade({
        hashlock: lock.hashlock,
        deal: dealJson(deal),
        role: maker ? 'maker' : 'taker',
        my_lock: lock.id,
        their_lock: null,
        my_economy: economy.id,
        their_economy: lock.counter_economy,
        status: 'waiting',
      });
      followed.add(lock.id).add(lock.hashlock);
    }
  }
}

/** Rebuilds the trades of a restored backup from the maker's own lock: it names everything but the deal link. */
export function recoverTrades() {
  const { trades, done } = takeRestoredTrades();
  for (const r of trades) {
    const lock = locksFrom(listEntries(r.economy)).find((l) => l.id === r.lock && l.hashlock === r.hashlock);
    const economy = getEconomy(r.economy);
    if (lock && economy && !getTrade(r.hashlock)) {
      const deal: DealLink = {
        v: '1',
        give_economy: r.economy,
        give_home: economy.home,
        give_amount: lock.amount,
        get_economy: lock.counter_economy,
        get_home: lock.counter_server,
        get_amount: lock.counter_amount,
        maker: lock.sender,
        taker: lock.recipient,
        maker_expires: lock.expires,
        taker_expires_max: String(Number(lock.expires) - 3600),
        hashlock: r.hashlock,
        maker_lock: lock.id,
      };
      insertTrade({
        hashlock: r.hashlock,
        deal: dealJson(deal),
        role: 'maker',
        my_lock: lock.id,
        their_lock: null,
        my_economy: r.economy,
        their_economy: lock.counter_economy,
        status: 'waiting',
      });
    }
    if (lock) done(r.hashlock);
  }
}
