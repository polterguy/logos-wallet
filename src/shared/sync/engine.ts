import {
  applyEntry,
  LedgerError,
  ZERO_HASH,
  stateHash,
  UnsupportedEntryError,
  type EconomyState,
  type LedgerEntry,
} from '@/core';
import { LogosError } from '@/shared/api/errors';
import { logos, type CheckpointDetail, type EconomyInfo } from '@/shared/api/logos';
import { transaction } from '@/shared/db/database';
import {
  getEconomy,
  getEntry,
  insertEntries,
  listEconomies,
  putEconomy,
  removeEconomy,
  setEconomyHome,
  setEconomyStatus,
  type EconomyRow,
} from '@/shared/db/economies';
import { queryClient } from '@/shared/api/query-client';
import { isOpen, listTrades } from '@/shared/db/trades';
import { useEconomyStore } from '@/shared/stores/economy';
import { hostOf } from '@/shared/lib/format';
import { now } from '@/shared/lib/time';
import { readCheckpoint, stateFromCheckpoint } from './checkpoints';
import { homeFrom, parseGenesis } from './home';
import { packState, unpackState } from './snapshot';

export type SyncStage = 'download' | 'signatures' | 'replay' | 'compare' | 'done';
export type SyncProgress = { stage: SyncStage; downloaded: number; checked: number; total: number };

/** What the Verify alert shows: expected against shown, and what it was found in. Kept with the economy as evidence. */
export type AlertDetail = {
  reason: string;
  entry?: string;
  expected?: string;
  shown?: string;
  /** Entries up to here still match what the app accepted. */
  matchesTo?: string;
  server: string;
  at: number;
  evidence?: LedgerEntry;
};

export class LedgerAlertError extends Error {
  constructor(public readonly detail: AlertDetail) {
    super(detail.reason);
    this.name = 'LedgerAlertError';
  }
}
export class UnsupportedEconomyError extends Error {
  constructor(name: string) {
    super(`${name} uses something newer than this app. Update the app to keep using it.`);
    this.name = 'UnsupportedEconomyError';
  }
}

export type SyncResult = { economy: EconomyRow; added: number; movedTo?: string };

const PAGE = 1000;
/** The replay hands the thread back this often, so the app keeps responding. */
const SLICE_MS = 12;
const breathe = () => new Promise<void>((r) => setTimeout(r, 0));

const states = new Map<string, EconomyState>();

/** The state this phone verified, rebuilt from the database the first time. */
export function verifiedState(id: string): EconomyState | undefined {
  const known = states.get(id);
  if (known) return known;
  const row = getEconomy(id);
  if (!row) return undefined;
  const state = unpackState(row.snapshot, row.state_hash);
  if (state.head.hash !== row.head_hash) throw new Error('The stored state does not match its ledger head');
  states.set(id, state);
  return state;
}

export const forgetStates = () => states.clear();

const refresh = (id: string) => {
  void queryClient.invalidateQueries({ queryKey: ['db', 'economies'] });
  void queryClient.invalidateQueries({ queryKey: ['db', 'entries', id] });
  void queryClient.invalidateQueries({ queryKey: ['state', id] });
};

const running = new Map<string, Promise<SyncResult>>();

/** Syncs one economy. Two callers at once share one run. */
export function syncEconomy(id: string, onProgress?: (p: SyncProgress) => void): Promise<SyncResult> {
  const current = running.get(id);
  if (current) return current;
  const run = sync(id, onProgress).finally(() => running.delete(id));
  running.set(id, run);
  return run;
}

async function sync(id: string, onProgress?: (p: SyncProgress) => void): Promise<SyncResult> {
  const row = getEconomy(id);
  if (!row) throw new Error('That economy is not on this phone');
  const before = verifiedState(id);
  try {
    const r = await follow({
      id,
      name: row.name,
      server: row.home,
      start: before,
      trustedFrom: row.trusted_from,
      onProgress,
    });
    return accept(row, r, before);
  } catch (e) {
    if (e instanceof LedgerAlertError) {
      setEconomyStatus(id, 'alert', JSON.stringify(e.detail));
      refresh(id);
    } else if (e instanceof UnsupportedEconomyError) {
      setEconomyStatus(id, 'unsupported', null);
      refresh(id);
    }
    throw e;
  }
}

type Followed = {
  state: EconomyState;
  entries: LedgerEntry[];
  server: string;
  trustedFrom: string;
  info: EconomyInfo;
};
type FollowArgs = {
  id: string;
  name: string;
  server: string;
  start?: EconomyState;
  trustedFrom: string;
  onProgress?: (p: SyncProgress) => void;
};

/** Downloads, verifies and compares. Touches nothing in the database; the caller stores the result or the alert. */
async function follow(
  { id, name, server, start, trustedFrom, onProgress }: FollowArgs,
  hops = 0,
): Promise<Followed> {
  const alert = (reason: string, more: Partial<AlertDetail> = {}): never => {
    throw new LedgerAlertError({ reason, server, at: now(), ...more });
  };
  const progress: SyncProgress = { stage: 'download', downloaded: 0, checked: 0, total: 0 };
  const report = (p: Partial<SyncProgress>) => onProgress?.(Object.assign(progress, p));
  report({});

  const info = await logos.economy(server);
  if (info.id !== id) alert('This server now serves a different economy.', { expected: id, shown: info.id });

  let state = start;
  const entries: LedgerEntry[] = [];
  const headSeq = state?.head.sequence ?? -1n;

  // The head we accepted must still be there, with the same hash. A shorter or rewritten ledger is the thing to catch.
  if (state) {
    const accepted = { entry: state.head.sequence.toString(), expected: state.head.hash };
    if (BigInt(info.sequence) < headSeq) {
      alert(`The server's ledger is shorter than the one you accepted: it ends at entry ${info.sequence}.`, {
        ...accepted,
        shown: info.ledger_hash,
      });
    }
    if (BigInt(info.compacted_to) < headSeq) {
      const [head] = await logos.ledger(server, (headSeq - 1n).toString(), 1);
      if (!head || head.hash !== state.head.hash || BigInt(head.sequence) !== headSeq) {
        const matchesTo = await lastMatch(id, server, headSeq, BigInt(info.compacted_to));
        const first = (matchesTo ?? -1n) + 1n;
        const ours = getEntry(id, Number(first));
        const [theirs] = await logos.ledger(server, (first - 1n).toString(), 1);
        alert(`Entry ${first} isn't the one you accepted.`, {
          entry: first.toString(),
          expected: ours?.hash ?? accepted.expected,
          shown: theirs?.hash ?? 'nothing',
          matchesTo: matchesTo?.toString(),
          evidence: theirs,
        });
      }
    }
  }

  const apply = async (page: LedgerEntry[]) => {
    let slice = Date.now();
    for (const e of page) {
      try {
        state = applyEntry(state, e);
      } catch (error) {
        if (error instanceof UnsupportedEntryError) throw new UnsupportedEconomyError(name);
        if (error instanceof LedgerError || error instanceof SyntaxError || error instanceof RangeError) {
          alert(`${error.message}.`, {
            entry: String(e.sequence),
            shown: e.hash,
            expected: state?.head.hash,
            matchesTo: state?.head.sequence.toString(),
            evidence: e,
          });
        }
        throw error;
      }
      entries.push(e);
      progress.checked++;
      if (Date.now() - slice > SLICE_MS) {
        report({ stage: 'signatures' });
        await breathe();
        slice = Date.now();
      }
    }
  };

  let after = headSeq;
  let from = trustedFrom;
  if (BigInt(info.compacted_to) > headSeq) {
    // A squash removed entries we never saw. Only the checkpoint's signatures, by elders we trust, can carry us over it.
    const kept = await pages(server, -1n, BigInt(info.compacted_to));
    const genesis = kept[0];
    if (!state) {
      if (!genesis || genesis.operation !== id)
        alert("The server's first entry isn't this economy's genesis.", {
          shown: genesis?.operation,
          expected: id,
        });
      await apply([genesis]);
    }
    const squashed = (await logos.checkpoints(server, 'ratified', { limit: 100 })).find(
      (c) => c.sequence === info.compacted_to,
    );
    if (!squashed)
      return alert(
        `The server deleted history up to entry ${info.compacted_to} but shows no checkpoint for it.`,
      );
    const detail = await logos.checkpoint(server, squashed.id);
    if (start) {
      const broken = await extendsAccepted(id, server, detail, start, trustedFrom).catch((e: unknown) =>
        e instanceof LogosError ? `The checkpoint chain could not be checked: ${e.message}` : String(e),
      );
      if (broken) alert(broken, { entry: info.compacted_to });
    }
    try {
      state = stateFromCheckpoint(detail, kept, state as unknown as EconomyState);
    } catch (e) {
      alert(`${e instanceof Error ? e.message : 'The checkpoint could not be checked'}.`, {
        entry: info.compacted_to,
      });
    }
    for (const e of kept) if (BigInt(e.sequence) > headSeq && !entries.includes(e)) entries.push(e);
    after = BigInt(info.compacted_to);
    // The hash too: the next checkpoint must chain back to exactly this one.
    from = `checkpoint:${info.compacted_to}:${(state as EconomyState).head.hash}`;
  }

  for (;;) {
    const page = await logos.ledger(server, after.toString(), PAGE);
    if (!page.length) break;
    report({
      stage: 'signatures',
      downloaded: progress.downloaded + page.length,
      total: progress.total + page.length,
    });
    await apply(page);
    after = BigInt(page[page.length - 1].sequence);
    if (page.length < PAGE) break;
  }
  if (!state) return alert('The server has no entries for this economy.');
  const done: EconomyState = state;

  // A migration in the entries we just verified: carry on at the new home, which must continue the same ledger.
  if (done.home !== server) {
    if (hops > 4) throw new Error('This economy keeps moving between servers.');
    const ahead = await follow(
      { id, name, server: done.home, start: done, trustedFrom: from, onProgress },
      hops + 1,
    );
    return { ...ahead, entries: [...entries, ...ahead.entries] };
  }

  report({ stage: 'replay' });
  await breathe();
  const computed = stateHash(done);
  report({ stage: 'compare' });
  const theirs = await logos.state(server);
  if (BigInt(theirs.sequence) > done.head.sequence && hops <= 4) {
    // Something landed between the two requests. Fetch it and compare again.
    const ahead = await follow({ id, name, server, start: done, trustedFrom: from, onProgress }, hops + 1);
    return { ...ahead, entries: [...entries, ...ahead.entries] };
  }
  if (theirs.state_hash !== computed)
    alert("The server's balances don't follow from its own ledger.", {
      entry: done.head.sequence.toString(),
      expected: computed,
      shown: theirs.state_hash,
    });
  if (theirs.ledger_hash !== done.head.hash)
    alert("The server's ledger head isn't the last entry it sent.", {
      entry: done.head.sequence.toString(),
      expected: done.head.hash,
      shown: theirs.ledger_hash,
    });
  report({ stage: 'done' });
  return { state: done, entries, server, trustedFrom: from, info };
}

/**
 * SPEC 5: a client MUST refuse a checkpoint that does not extend the chain it accepted. Follows `previous` back to the
 * first checkpoint at or below the head this phone accepted, which must name the same entry. Ids are hashes of their
 * payloads, so the server can't invent the chain. Returns why it fails, or nothing.
 */
async function extendsAccepted(
  id: string,
  server: string,
  top: CheckpointDetail,
  start: EconomyState,
  trustedFrom: string,
): Promise<string | undefined> {
  const [, trustedSeq, trustedHash] = trustedFrom.split(':');
  const floor = trustedSeq === undefined ? -1n : BigInt(trustedSeq);
  let c = readCheckpoint(top.id, top.payload).fields;
  for (let hops = 0; hops < 1000; hops++) {
    if (c.economy !== id) return 'The checkpoint chain belongs to another economy.';
    const seq = BigInt(c.sequence);
    if (seq <= start.head.sequence) {
      if (seq < floor)
        return `The checkpoint chain skips the checkpoint at entry ${trustedSeq} that you accepted.`;
      const ours =
        seq === start.head.sequence
          ? start.head.hash
          : seq === floor && trustedHash
            ? trustedHash
            : getEntry(id, Number(seq))?.hash;
      if (ours !== c.ledger_hash)
        return `The checkpoint chain doesn't pass through entry ${c.sequence} as you accepted it.`;
      return undefined;
    }
    if (c.previous === ZERO_HASH)
      return floor >= 0n
        ? `The checkpoint chain doesn't include the checkpoint at entry ${trustedSeq} that you accepted.`
        : undefined;
    const previous = c.previous;
    c = readCheckpoint(previous, (await logos.checkpoint(server, previous)).payload).fields;
  }
  return 'The checkpoint chain is too long to check.';
}

async function pages(server: string, after: bigint, upTo: bigint): Promise<LedgerEntry[]> {
  const out: LedgerEntry[] = [];
  let at = after;
  for (;;) {
    const page = await logos.ledger(server, at.toString(), PAGE);
    const inside = page.filter((e) => BigInt(e.sequence) <= upTo);
    out.push(...inside);
    if (page.length < PAGE || inside.length < page.length) return out;
    at = BigInt(page[page.length - 1].sequence);
  }
}

/** The last entry both ledgers agree on, by halving: hashes are chained, so one match covers everything before it. */
async function lastMatch(
  id: string,
  server: string,
  head: bigint,
  compactedTo: bigint,
): Promise<bigint | undefined> {
  let lo = compactedTo < 0n ? 0n : compactedTo + 1n;
  let hi = head - 1n;
  let found: bigint | undefined;
  while (lo <= hi) {
    const mid = (lo + hi) / 2n;
    const ours = getEntry(id, Number(mid));
    const [theirs] = await logos.ledger(server, (mid - 1n).toString(), 1);
    if (ours && theirs && BigInt(theirs.sequence) === mid && theirs.hash === ours.hash) {
      found = mid;
      lo = mid + 1n;
    } else hi = mid - 1n;
  }
  return found;
}

/**
 * When an entry happened. Entries carry no signed time, except claims and refunds. For the rest we know when this phone
 * first saw them, and 0 marks the ones that came with the first download.
 */
const seenAt = (first: boolean) => (e: LedgerEntry) => {
  const p = JSON.parse(e.payload) as { time?: string };
  return p.time ? Number(p.time) : first ? 0 : now();
};

export type Accepted = { economy: EconomyRow; before?: EconomyState; state: EconomyState; movedTo?: string };
const listeners = new Set<(a: Accepted) => void>();
/** Runs after every ledger that checked out: for toasts and badges, never for anything the check depends on. */
export function onAccepted(f: (a: Accepted) => void) {
  listeners.add(f);
  return () => void listeners.delete(f);
}

function accept(row: EconomyRow, r: Followed, before: EconomyState | undefined): SyncResult {
  const next: EconomyRow = {
    ...row,
    home: r.state.home,
    head_seq: r.state.head.sequence.toString(),
    head_hash: r.state.head.hash,
    state_hash: stateHash(r.state),
    snapshot: packState(r.state),
    trusted_from: r.trustedFrom,
    verified_at: now(),
    status: 'ok',
    alert: null,
  };
  transaction(() => {
    insertEntries(row.id, r.entries, seenAt(!before));
    putEconomy(next);
  });
  states.set(row.id, r.state);
  refresh(row.id);
  const movedTo = before && row.home !== next.home ? next.home : undefined;
  for (const f of listeners) f({ economy: next, before, state: r.state, movedTo });
  return { economy: next, added: r.entries.length, movedTo };
}

export type FoundEconomy = {
  id: string;
  info: EconomyInfo;
  genesis: Record<string, string>;
  home: string;
  /** The server asked is not the home. */ elsewhere: boolean;
};

/** Steps 1 to 3 of adding an economy: prove the id, then find the home (frontend.md 7.1). */
export async function findEconomy(id: string, server: string): Promise<FoundEconomy> {
  const info = await logos.economy(server);
  if (info.id !== id) throw new Error(`${hostOf(server)} serves a different economy: ${info.name}.`);
  const genesis = parseGenesis(info.genesis, id);
  const home = homeFrom(genesis, await logos.migrations(server));
  return { id, info, genesis, home, elsewhere: home !== server };
}

/** Verifies the whole ledger from its first entry and adds the economy only if everything checks out. */
export async function addEconomy(
  found: FoundEconomy,
  server: string,
  onProgress?: (p: SyncProgress) => void,
): Promise<SyncResult> {
  const existing = getEconomy(found.id);
  if (existing) return syncEconomy(found.id, onProgress);
  const g = found.genesis;
  // Start where the person pointed us. If the ledger holds a migration, the replay itself leads to the new home.
  const source = found.elsewhere && found.home !== g.server ? server : found.home;
  const r = await follow({ id: found.id, name: g.name, server: source, trustedFrom: 'genesis', onProgress });
  const row: EconomyRow = {
    id: found.id,
    name: g.name,
    currency: g.currency,
    symbol: g.symbol,
    precision: Number(g.precision),
    genesis: found.info.genesis,
    home: found.home,
    added_at: now(),
    head_seq: '-1',
    head_hash: '',
    state_hash: '',
    verified_at: 0,
    status: 'ok',
    snapshot: '',
    trusted_from: 'genesis',
    alert: null,
  };
  return accept(row, r, undefined);
}

/** Verifies from genesis again in memory, and only compares: the accepted ledger stays as it is. */
export async function fullCheck(id: string, onProgress?: (p: SyncProgress) => void): Promise<SyncResult> {
  const row = getEconomy(id);
  if (!row) throw new Error('That economy is not on this phone');
  const result = await syncEconomy(id);
  const state = verifiedState(id);
  try {
    const again = await follow({
      id,
      name: row.name,
      server: result.economy.home,
      trustedFrom: 'genesis',
      onProgress,
    });
    if (
      state &&
      again.state.head.sequence === state.head.sequence &&
      again.state.head.hash !== state.head.hash
    )
      throw new LedgerAlertError({
        reason: 'The history from the first entry leads somewhere else.',
        server: row.home,
        at: now(),
        expected: state.head.hash,
        shown: again.state.head.hash,
      });
    return { ...result, added: again.entries.length };
  } catch (e) {
    if (e instanceof LedgerAlertError) {
      setEconomyStatus(id, 'alert', JSON.stringify(e.detail));
      refresh(id);
    }
    throw e;
  }
}

/**
 * Removes an economy and what this phone verified of it. Keys stay, so adding it again brings the wallet back. Refused
 * while a trade still runs through it: the trade needs that ledger to claim or refund.
 */
export function leaveEconomy(id: string) {
  if (listTrades().some((t) => isOpen(t) && (t.my_economy === id || t.their_economy === id)))
    throw new Error('A trade in this economy is still open. Wait until it ends, then remove it.');
  transaction(() => removeEconomy(id));
  states.delete(id);
  const { selected, select } = useEconomyStore.getState();
  if (selected === id) select(null);
  refresh(id);
}

/** Syncs every economy, one after another. A server that doesn't answer doesn't stop the rest. */
export async function syncAll(): Promise<{ id: string; error?: unknown; movedTo?: string }[]> {
  const out: { id: string; error?: unknown; movedTo?: string }[] = [];
  for (const e of listEconomies()) {
    if (e.status === 'alert') continue;
    try {
      out.push({ id: e.id, movedTo: (await syncEconomy(e.id)).movedTo });
    } catch (error) {
      out.push({ id: e.id, error });
    }
  }
  return out;
}

export const isUnreachable = (e: unknown) =>
  e instanceof LogosError && (e.kind === 'network' || e.kind === 'server');
export { setEconomyHome };
