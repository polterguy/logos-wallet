import v1 from './v1.json';
import ex from './exchange-v1.json';
import {
  canonical, canonicalSignatures, canonicalState, entryHash, importPkcs8, payloads, replay, sha256, sign,
  stateHash, verify, applyEntry, type LedgerEntry, generateKeyPair, exportPkcs8, rawToDer, fromBase64, isServerUrl,
  formatAmount, parseAmount, checkCounterLock, createSecret, hashlockOf,
} from '..';
import { p256 } from '@noble/curves/p256';
import { sha256 as h } from '@noble/hashes/sha256';
import { utf8 } from '../encoding';

type Op = (typeof v1.operations)[number] | (typeof ex.operations)[number];
const economy = v1.economy;

/** Rebuild each payload from its fields with the client's own builders, never from the vector's payload. */
function build(op: Op): string {
  const f = op.fields as unknown as Record<string, string>;
  switch (op.type) {
    case 'genesis': {
      const { signature: _s, ...rest } = f;
      return payloads.genesis(rest as never).payload;
    }
    case 'wallet.create': return payloads.walletCreate(economy, f.key).payload;
    case 'transfer': return payloads.transfer({ economy, sender: f.sender, recipient: f.recipient, amount: f.amount, nonce: f.nonce }).payload;
    case 'exchange.lock': {
      const { signature: _s, ...rest } = f;
      return payloads.lock({ economy, ...rest } as never).payload;
    }
    case 'exchange.claim': return payloads.claim({ economy, lock: f.lock, secret: f.secret, time: f.time }).payload;
    case 'exchange.refund': return payloads.refund({ economy, lock: f.lock, time: f.time }).payload;
  }
  throw new Error(op.type);
}

const toEntry = (op: Op): LedgerEntry => ({
  sequence: op.sequence, previous: op.previous, operation: op.operation, type: op.type,
  payload: op.payload, signatures: op.signatures, hash: op.hash,
});

describe.each([['v1.json', v1.operations], ['exchange-v1.json', ex.operations]] as const)('%s operations', (_n, ops) => {
  it.each(ops.map((o) => [`${o.sequence} ${o.type}`, o] as const))('%s reproduces byte for byte', (_l, op) => {
    const payload = build(op);
    expect(payload).toBe(op.payload);
    expect(sha256(payload)).toBe(op.operation);
    const sigs = JSON.parse(op.signatures);
    expect(canonicalSignatures(sigs)).toBe(op.signatures);
    for (const s of sigs) expect(verify(payload, s.signature, s.key)).toBe(true);
    if ('signature' in op.fields) expect(sigs[0].signature).toBe((op.fields as { signature: string }).signature);
    expect(canonical(JSON.parse(op.entry))).toBe(op.entry);
    expect(entryHash(economy, op.operation, op.previous, op.sequence, op.signatures)).toBe(op.hash);
    expect(sha256(op.entry)).toBe(op.hash);
  });
});

describe('state', () => {
  it('v1: replay gives the vector state and state hash', () => {
    const s = replay(v1.operations.map(toEntry));
    expect(s.economy).toBe(v1.economy);
    expect(canonicalState(s)).toBe(v1.state);
    expect(stateHash(s)).toBe(v1.state_hash);
  });
  it('exchange: replay on top of v1 gives the vector state, with the outstanding lock', () => {
    const s = replay(ex.operations.map(toEntry), replay(v1.operations.map(toEntry)));
    expect(canonicalState(s)).toBe(ex.state);
    expect(stateHash(s)).toBe(ex.state_hash);
  });
  it('rejects a tampered entry anywhere', () => {
    const entries = v1.operations.map(toEntry);
    const bad = entries.map((e, i) => (i === 2 ? { ...e, hash: e.hash.replace(/^./, e.hash[0] === 'a' ? 'b' : 'a') } : e));
    expect(() => replay(bad)).toThrow(/entry hash/);
    const reordered = [entries[0], entries[2], entries[1]];
    expect(() => replay(reordered)).toThrow();
  });
  it('stops on an unknown entry type instead of skipping it', () => {
    const s = replay(v1.operations.map(toEntry));
    const p = canonical({ economy, type: 'future.thing' });
    const op = sha256(p);
    const e = { sequence: '3', previous: s.head.hash, operation: op, payload: p, signatures: '[]', hash: entryHash(economy, op, s.head.hash, '3', '[]') };
    expect(() => applyEntry(s, e)).toThrow(/unsupported/);
  });
});

describe('invalid vectors', () => {
  it.each(v1.invalid.map((i) => [i.why, i] as const))('%s', (_w, inv) => {
    const f = inv.fields as unknown as Record<string, string>;
    let ok: boolean;
    try {
      const p = payloads.transfer({ economy, sender: f.sender, recipient: f.recipient, amount: f.amount, nonce: f.nonce }).payload;
      ok = verify(p, f.signature, f.sender);
    } catch { ok = false; }
    expect(ok).toBe(false);
  });
  it.each(ex.invalid.map((i) => [i.why, i] as const))('%s', (_w, inv) => {
    // Apply the bad claim/refund right after the lock it targets was created.
    const all = [...v1.operations, ...ex.operations].map(toEntry);
    let s = replay(all.slice(0, v1.operations.length));
    for (const e of ex.operations.map(toEntry)) {
      if (!s.locks.has(inv.fields.lock)) s = applyEntry(s, e); else break;
    }
    const built = inv.fields.type === 'exchange.claim'
      ? payloads.claim({ economy, lock: inv.fields.lock, secret: (inv.fields as { secret: string }).secret, time: inv.fields.time })
      : payloads.refund({ economy, lock: inv.fields.lock, time: inv.fields.time });
    const seq = String(s.head.sequence + 1n);
    const e = { sequence: seq, previous: s.head.hash, operation: built.id, payload: built.payload, signatures: '[]',
      hash: entryHash(economy, built.id, s.head.hash, seq, '[]') };
    expect(() => applyEntry(s, e)).toThrow(new RegExp(inv.error));
  });
});

describe('keys and signatures', () => {
  it('imports the published PKCS#8 test keys', () => {
    expect(importPkcs8(v1.keys.founder.private).publicKey).toBe(v1.keys.founder.public);
    expect(importPkcs8(v1.keys.bob.private).publicKey).toBe(v1.keys.bob.public);
  });
  it('our signatures verify, also with an independent verifier', () => {
    const kp = importPkcs8(v1.keys.founder.private);
    const p = v1.operations[2].payload;
    const sig = sign(p, kp.privateKey);
    expect(verify(p, sig, kp.publicKey)).toBe(true);
    expect(p256.verify(fromBase64(sig), h(utf8(p)), p256.getPublicKey(kp.privateKey, false), { format: 'der' })).toBe(true);
    expect(verify(p.replace('"100"', '"101"'), sig, kp.publicKey)).toBe(false);
  });
  it('generated keys round-trip through PKCS#8', () => {
    const kp = generateKeyPair();
    expect(importPkcs8(exportPkcs8(kp.privateKey)).publicKey).toBe(kp.publicKey);
    expect(kp.publicKey).toHaveLength(124);
  });
  it('converts Web Crypto raw signatures to DER', () => {
    const kp = generateKeyPair();
    const p = '{"a":"b"}';
    const raw = p256.sign(h(utf8(p)), kp.privateKey).toCompactRawBytes();
    expect(verify(p, rawToDer(raw), kp.publicKey)).toBe(true);
  });
});

describe('helpers', () => {
  it('server URLs follow SPEC 2.4', () => {
    expect(isServerUrl('https://evangeline-team.us.ainiro.io/magic/modules/logos/v1')).toBe(true);
    for (const bad of ['http://a.com/x', 'https://10.0.0.1/x', 'https://localhost/x', 'https://a.local/x', 'https://a.com/x/', 'https://a.internal'])
      expect(isServerUrl(bad)).toBe(false);
  });
  it('formats and parses amounts', () => {
    expect(formatAmount('123456', 2)).toBe('1,234.56');
    expect(formatAmount('5', 2)).toBe('0.05');
    expect(formatAmount('7', 0)).toBe('7');
    expect(parseAmount('1,234.5', 2)).toBe('123450');
    expect(() => parseAmount('1.234', 2)).toThrow();
  });
  it('secrets are 64 hex and hash to their hashlock', () => {
    const { secret, hashlock } = createSecret();
    expect(secret).toMatch(/^[0-9a-f]{64}$/);
    expect(hashlockOf(secret)).toBe(hashlock);
  });
  it('flags every mismatch in the counter lock', () => {
    const lock = { amount: '500', counter_amount: '100', counter_economy: 'a'.repeat(64), counter_server: 'https://a.example.com/v1',
      expires: '2000', hashlock: 'c'.repeat(64), id: 'd'.repeat(64), recipient: 'R', sender: 'S', status: 'locked' };
    const deal = { otherEconomy: 'b'.repeat(64), otherHome: 'https://b.example.com/v1', myEconomy: 'a'.repeat(64), myHome: 'https://a.example.com/v1',
      otherAmount: '500', otherRecipient: 'R', myAmount: '100', hashlock: 'c'.repeat(64), otherExpires: '2000', claimsFirst: true, safetySeconds: 600 };
    const ctx = { servedBy: deal.otherHome, servedEconomy: deal.otherEconomy, now: 1000, pendingMint: false };
    expect(checkCounterLock(lock, deal, ctx).ok).toBe(true);
    expect(checkCounterLock({ ...lock, counter_amount: '99' }, deal, ctx).problems).toHaveLength(1);
    expect(checkCounterLock(lock, deal, { ...ctx, servedBy: 'https://copy.example.com/v1' }).ok).toBe(false);
    expect(checkCounterLock(lock, deal, { ...ctx, now: 1500 }).ok).toBe(false);
  });
});
