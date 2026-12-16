import { canonicalState, formats, stateHash, ZERO_HASH, type EconomyState, type Lock } from '@/core';

/**
 * A replayed state as text, so the app continues from the head it accepted without replaying from genesis at every
 * launch. The stored text is only trusted if it hashes to the state hash accepted with it.
 */
export function packState(s: EconomyState): string {
  return JSON.stringify({
    state: canonicalState(s),
    genesis: s.genesis,
    executed: [...s.executed],
    home: s.home,
  });
}

type Parsed = {
  economy: string;
  elders: string[];
  elders_version: string;
  epoch: string;
  ledger_hash: string;
  sequence: string;
  supply: string;
  wallets: { key: string; balance: string; nonce: string }[];
  locks?: Lock[];
};

/** Rebuilds a state from its canonical JSON. Throws unless writing it out again gives the very same text. */
export function parseState(
  text: string,
  rest: { genesis: Record<string, string>; executed: Iterable<string>; home: string },
): EconomyState {
  const p = JSON.parse(text) as Parsed;
  const s: EconomyState = {
    economy: p.economy,
    genesis: rest.genesis,
    elders: new Set(p.elders),
    eldersVersion: BigInt(p.elders_version),
    epoch: BigInt(p.epoch),
    supply: BigInt(p.supply),
    wallets: new Map(p.wallets.map((w) => [w.key, { balance: BigInt(w.balance), nonce: BigInt(w.nonce) }])),
    locks: new Map((p.locks ?? []).map((l) => [l.id, l])),
    executed: new Set(rest.executed),
    home: rest.home,
    head: { sequence: BigInt(p.sequence), hash: p.ledger_hash },
  };
  if (!formats.hash.test(s.head.hash) || s.head.hash === ZERO_HASH || canonicalState(s) !== text)
    throw new Error('The stored state is damaged');
  return s;
}

export function unpackState(text: string, expectedHash: string): EconomyState {
  const p = JSON.parse(text) as {
    state: string;
    genesis: Record<string, string>;
    executed: string[];
    home: string;
  };
  const s = parseState(p.state, p);
  if (stateHash(s) !== expectedHash)
    throw new Error('The stored state does not match the hash accepted with it');
  return s;
}
