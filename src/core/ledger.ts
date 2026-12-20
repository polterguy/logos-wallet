import { canonical, sha256 } from './canonical';
import { verify } from './keys';
import * as build from './payloads';
import { MAX_SUPPLY, isAmount, vote as votePayload } from './payloads';

export const ZERO_HASH = '0'.repeat(64);

/** One ledger entry as GET ledger, backups and the test vectors give it (SPEC 3). */
export type LedgerEntry = {
  sequence: string | number;
  previous: string;
  operation: string;
  type?: string;
  algorithm?: string;
  payload: string;
  signatures: string;
  hash: string;
};

export type Lock = {
  amount: string; counter_amount: string; counter_economy: string; counter_server: string;
  expires: string; hashlock: string; id: string; recipient: string; sender: string;
};

/** The replayed economy. Amounts are bigint while computing, strings in the canonical state. */
export type EconomyState = {
  economy: string;
  genesis: Record<string, string>;
  elders: Set<string>;
  eldersVersion: bigint;
  epoch: bigint;
  supply: bigint;
  wallets: Map<string, { balance: bigint; nonce: bigint }>;
  locks: Map<string, Lock>;
  executed: Set<string>;
  /** Home server: the genesis server, or the latest executed migration's (SPEC 2.1, 8.1). */
  home: string;
  head: { sequence: bigint; hash: string };
};

export class LedgerError extends Error {
  constructor(public readonly sequence: string, message: string) {
    super(`Entry ${sequence}: ${message}`);
  }
}

export class UnsupportedEntryError extends LedgerError {}

export function entryHash(economy: string, operation: string, previous: string, sequence: string, signatures: string): string {
  return sha256(canonical({ economy, operation, previous, sequence, signatures: sha256(signatures) }));
}

/** SPEC 4: canonical state, with locks only when outstanding. */
export function canonicalState(s: EconomyState): string {
  const byteSort = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  const elders = [...s.elders].sort(byteSort).map((e) => `"${e}"`).join(',');
  const wallets = [...s.wallets.entries()].sort(([a], [b]) => byteSort(a, b))
    .map(([key, w]) => canonical({ balance: w.balance.toString(), key, nonce: w.nonce.toString() })).join(',');
  const locks = [...s.locks.values()].sort((a, b) => byteSort(a.id, b.id)).map((l) => canonical(l)).join(',');
  const parts = [
    `"economy":"${s.economy}"`,
    `"elders":[${elders}]`,
    `"elders_version":"${s.eldersVersion}"`,
    `"epoch":"${s.epoch}"`,
    `"ledger_hash":"${s.head.hash}"`,
    ...(s.locks.size ? [`"locks":[${locks}]`] : []),
    `"sequence":"${s.head.sequence}"`,
    `"supply":"${s.supply}"`,
    `"version":"1"`,
    `"wallets":[${wallets}]`,
  ];
  return `{${parts.join(',')}}`;
}

export const stateHash = (s: EconomyState): string => sha256(canonicalState(s));

const KNOWN = new Set(['genesis', 'wallet.create', 'transfer', 'exchange.lock', 'exchange.claim', 'exchange.refund',
  'mint', 'elder.add', 'elder.remove', 'server.migrate']);

/**
 * Replays ledger entries and checks every rule of SPEC 2 and 3. Throws a LedgerError on the first
 * failure; never skips an entry. Pass `state` to continue from a state you already trust.
 */
export function replay(entries: LedgerEntry[], state?: EconomyState): EconomyState {
  let s = state;
  for (const e of entries) s = applyEntry(s, e);
  if (!s) throw new Error('No entries to replay');
  return s;
}

export function applyEntry(s: EconomyState | undefined, e: LedgerEntry): EconomyState {
  const seq = String(e.sequence);
  const fail = (m: string): never => { throw new LedgerError(seq, m); };
  let p: Record<string, string>;
  try { p = JSON.parse(e.payload); } catch { return fail('payload is not JSON'); }
  if (canonical(p) !== e.payload) fail('payload is not canonical');
  const type = p.type;
  if (!KNOWN.has(type)) throw new UnsupportedEntryError(seq, `unknown entry type "${type}", the ledger is unsupported`);
  if (e.type !== undefined && e.type !== type) fail('entry type does not match its payload');
  if (e.algorithm !== undefined && e.algorithm !== 'ES256') fail(`unsupported algorithm ${e.algorithm}`);
  if (sha256(e.payload) !== e.operation) fail('operation is not the hash of its payload');

  const economy = type === 'genesis' ? e.operation : s?.economy;
  if (!economy) return fail('the ledger must start with genesis');
  const expectedSeq = s ? s.head.sequence + 1n : 0n;
  if (BigInt(seq) !== expectedSeq) fail(`expected sequence ${expectedSeq}`);
  const expectedPrev = s ? s.head.hash : ZERO_HASH;
  if (e.previous !== expectedPrev) fail('previous does not link to the prior entry');
  if (entryHash(economy, e.operation, e.previous, seq, e.signatures) !== e.hash) fail('entry hash does not recompute');
  if (type !== 'genesis' && p.economy !== economy) fail('payload names another economy');

  let sigs: { key: string; signature: string }[];
  try { sigs = JSON.parse(e.signatures); } catch { return fail('signatures are not JSON'); }
  const single = (signer: string) => {
    if (sigs.length !== 1 || sigs[0].key !== signer) fail('must carry exactly the signer\'s signature');
    if (!verify(e.payload, sigs[0].signature, signer)) fail('signature does not verify');
  };

  if (type === 'genesis') {
    if (s) fail('genesis must be first');
    single(p.founder);
    if (!isAmount(p.initial_supply)) fail('invalid initial supply');
    if (!p.server) fail('genesis has no server (pre-1.2.0 ledgers are unsupported)');
    wellFormed(type, p, fail);
    const supply = BigInt(p.initial_supply);
    return {
      economy, genesis: p, elders: new Set([p.founder]), eldersVersion: 1n, epoch: 1n, supply,
      wallets: new Map([[p.founder, { balance: supply, nonce: 0n }]]), locks: new Map(), executed: new Set(),
      home: p.server, head: { sequence: 0n, hash: e.hash },
    };
  }

  wellFormed(type, p, fail);
  const next = clone(s!);
  next.head = { sequence: BigInt(seq), hash: e.hash };
  const wallet = (k: string) => next.wallets.get(k) ?? fail(`wallet ${short(k)} is not registered`);

  switch (type) {
    case 'wallet.create':
      single(p.key);
      if (next.wallets.has(p.key)) fail('wallet already registered');
      next.wallets.set(p.key, { balance: 0n, nonce: 0n });
      break;
    case 'transfer':
    case 'exchange.lock': {
      single(p.sender);
      if (!isAmount(p.amount)) fail('invalid amount');
      if (p.sender === p.recipient) fail('sender and recipient are the same');
      const from = wallet(p.sender); wallet(p.recipient);
      if (BigInt(p.nonce) !== from.nonce + 1n) fail('nonce is not the sender\'s next nonce');
      const amt = BigInt(p.amount);
      if (from.balance < amt) fail('insufficient balance');
      from.balance -= amt; from.nonce += 1n;
      if (type === 'transfer') wallet(p.recipient).balance += amt;
      else next.locks.set(e.operation, {
        amount: p.amount, counter_amount: p.counter_amount, counter_economy: p.counter_economy, counter_server: p.counter_server,
        expires: p.expires, hashlock: p.hashlock, id: e.operation, recipient: p.recipient, sender: p.sender,
      });
      break;
    }
    case 'exchange.claim':
    case 'exchange.refund': {
      if (sigs.length !== 0) fail('claims and refunds carry no signatures');
      const l = next.locks.get(p.lock) ?? fail('lock is not outstanding');
      const t = BigInt(p.time), exp = BigInt(l.expires);
      if (type === 'exchange.claim') {
        if (sha256(p.secret) !== l.hashlock) fail('secret does not match the hashlock');
        if (t >= exp) fail('lock has expired');
        wallet(l.recipient).balance += BigInt(l.amount);
      } else {
        if (t < exp) fail('lock has not expired');
        wallet(l.sender).balance += BigInt(l.amount);
      }
      next.locks.delete(p.lock);
      break;
    }
    default: {
      // An executed proposal: its signatures are the yes votes (SPEC 2.5, 3).
      if (next.executed.has(e.operation)) fail('proposal already executed');
      if (BigInt(p.elders_version) !== next.eldersVersion) fail('proposal references an outdated eldership');
      wallet(p.proposer);
      const required = BigInt(Math.floor(next.elders.size / 2) + 1);
      const seen = new Set<string>();
      let prevKey = '';
      for (const v of sigs) {
        if (v.key <= prevKey) fail('votes are not sorted by key or repeat an elder');
        prevKey = v.key;
        if (!next.elders.has(v.key)) fail(`vote from ${short(v.key)}, who is not an elder`);
        const vp = votePayload({ economy, elder: v.key, proposal: e.operation, vote: 'yes' }).payload;
        if (!verify(vp, v.signature, v.key)) fail(`vote from ${short(v.key)} does not verify`);
        seen.add(v.key);
      }
      if (BigInt(seen.size) < required) fail(`only ${seen.size} yes votes, ${required} required`);
      if (type === 'mint') {
        const amt = BigInt(p.amount);
        if (next.supply + amt > MAX_SUPPLY) fail('mint exceeds the maximum supply');
        wallet(p.recipient).balance += amt;
        next.supply += amt;
      } else if (type === 'elder.add') {
        wallet(p.elder);
        if (next.elders.has(p.elder)) fail('already an elder');
        next.elders.add(p.elder); next.eldersVersion += 1n;
      } else if (type === 'elder.remove') {
        if (!next.elders.has(p.elder)) fail('not an elder');
        if (next.elders.size === 1) fail('cannot remove the final elder');
        next.elders.delete(p.elder); next.eldersVersion += 1n;
      } else {
        next.epoch += 1n; next.home = p.server;
      }
      next.executed.add(e.operation);
    }
  }
  let total = 0n;
  for (const w of next.wallets.values()) total += w.balance;
  for (const l of next.locks.values()) total += BigInt(l.amount);
  if (total !== next.supply) fail('balances and locks no longer add up to the supply');
  return next;
}

/**
 * Every field in the formats of SPEC 1.3, checked by rebuilding the payload with the builders the app signs with. A
 * server must refuse anything else, but a dishonest one may not, and a screen should never meet a value it can't read.
 */
function wellFormed(type: string, p: Record<string, string>, fail: (m: string) => never) {
  let rebuilt: string;
  try {
    rebuilt = rebuild(type, p);
  } catch (e) {
    return fail(`malformed payload: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (rebuilt !== canonical(p)) fail('payload has fields its type does not have');
}

function rebuild(type: string, p: Record<string, string>): string {
  switch (type) {
    case 'genesis':
      return build.genesis({ name: p.name, currency: p.currency, symbol: p.symbol, precision: p.precision,
        initial_supply: p.initial_supply, founder: p.founder, nonce: p.nonce, server: p.server }).payload;
    case 'wallet.create':
      return build.walletCreate(p.economy, p.key).payload;
    case 'transfer':
      return build.transfer({ economy: p.economy, sender: p.sender, recipient: p.recipient, amount: p.amount,
        nonce: p.nonce }).payload;
    case 'exchange.lock':
      return build.lock({ economy: p.economy, sender: p.sender, recipient: p.recipient, amount: p.amount,
        nonce: p.nonce, hashlock: p.hashlock, expires: p.expires, counter_economy: p.counter_economy,
        counter_server: p.counter_server, counter_amount: p.counter_amount }).payload;
    case 'exchange.claim':
      return build.claim({ economy: p.economy, lock: p.lock, secret: p.secret, time: p.time }).payload;
    case 'exchange.refund':
      return build.refund({ economy: p.economy, lock: p.lock, time: p.time }).payload;
    default:
      return build.proposal({ type: type as build.ProposalType, economy: p.economy, proposer: p.proposer,
        elders_version: p.elders_version, expires: p.expires, nonce: p.nonce, amount: p.amount,
        recipient: p.recipient, reason: p.reason, elder: p.elder, server: p.server }).payload;
  }
}

function clone(s: EconomyState): EconomyState {
  return {
    ...s,
    elders: new Set(s.elders),
    wallets: new Map([...s.wallets].map(([k, w]) => [k, { ...w }])),
    locks: new Map(s.locks),
    executed: new Set(s.executed),
    head: { ...s.head },
  };
}

const short = (k: string) => `${k.slice(36, 44)}…`;
