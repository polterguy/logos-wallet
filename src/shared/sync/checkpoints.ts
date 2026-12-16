import { canonical, payloads, sha256, stateHash, verify, type EconomyState, type LedgerEntry } from '@/core';
import type { CheckpointDetail } from '@/shared/api/logos';
import { parseState } from './snapshot';

const majority = (elders: number) => Math.floor(elders / 2) + 1;

export type SignatureLike = {
  elder: string;
  signature: string;
  delegation?: { delegate: string; nonce: string; signature: string };
};

/** Distinct trusted elders who really signed this payload, themselves or through a delegate they signed for (SPEC 5.1). */
export function countSigners(
  payload: string,
  economy: string,
  elders: ReadonlySet<string>,
  signatures: SignatureLike[],
): number {
  const signed = new Set<string>();
  for (const s of signatures) {
    if (!elders.has(s.elder) || signed.has(s.elder)) continue;
    if (verify(payload, s.signature, s.elder)) signed.add(s.elder);
    else if (s.delegation) {
      const d = s.delegation;
      try {
        const granted = payloads.delegate({
          economy,
          wallet: s.elder,
          delegate: d.delegate,
          nonce: d.nonce,
        }).payload;
        if (verify(granted, d.signature, s.elder) && verify(payload, s.signature, d.delegate))
          signed.add(s.elder);
      } catch {
        // a malformed delegation proves nothing
      }
    }
  }
  return signed.size;
}

/** The signatures of one kind, each with the delegation that authorised it. */
export const signaturesOf = (c: CheckpointDetail, kind: string): SignatureLike[] =>
  c.signatures
    .filter((s) => s.kind === kind)
    .map((s) => ({
      elder: s.elder,
      signature: s.signature,
      delegation: c.delegations.find((d) => d.kind === kind && d.elder === s.elder),
    }));

export type CheckpointFields = {
  economy: string;
  elders_version: string;
  epoch: string;
  ledger_hash: string;
  previous: string;
  sequence: string;
  state_hash: string;
  supply: string;
};

/** Rebuilds the checkpoint payload with the core's builder and checks the id, so nobody signs what a server wrote. */
export function readCheckpoint(
  id: string,
  payload: string,
): { fields: CheckpointFields; built: ReturnType<typeof payloads.checkpoint> } {
  const { type, ...fields } = JSON.parse(payload) as CheckpointFields & { type: string };
  if (type !== 'ledger.checkpoint') throw new Error('This is not a checkpoint');
  const built = payloads.checkpoint({
    economy: fields.economy,
    elders_version: fields.elders_version,
    epoch: fields.epoch,
    ledger_hash: fields.ledger_hash,
    previous: fields.previous,
    sequence: fields.sequence,
    state_hash: fields.state_hash,
    supply: fields.supply,
  });
  if (built.payload !== payload || built.id !== id) throw new Error('The checkpoint does not match its id');
  return { fields, built };
}

/** What differs between a checkpoint and the state this phone computed at the same entry. Empty means they agree. */
export function compareCheckpoint(f: CheckpointFields, s: EconomyState): string[] {
  const differs: string[] = [];
  const same = (ok: boolean, what: string) => {
    if (!ok) differs.push(what);
  };
  same(f.economy === s.economy, 'the economy');
  same(f.sequence === s.head.sequence.toString(), 'the entry number');
  same(f.ledger_hash === s.head.hash, 'the ledger hash');
  same(f.state_hash === stateHash(s), 'the state hash');
  same(f.supply === s.supply.toString(), 'the supply');
  same(f.epoch === s.epoch.toString(), 'the epoch');
  same(f.elders_version === s.eldersVersion.toString(), 'the elders version');
  return differs;
}

/**
 * The elders and supply at a checkpoint, worked out from the proposal entries a squash never deletes: each one needs yes
 * votes from most of the elders before it (SPEC 7, step 2). Starts from the state we trust, or from genesis.
 */
export function trustFrom(kept: LedgerEntry[], start: EconomyState, upTo: bigint) {
  const elders = new Set(start.elders);
  const executed = new Set(start.executed);
  let { supply, epoch, home, eldersVersion } = start;
  for (const e of kept) {
    const seq = BigInt(e.sequence);
    if (seq <= start.head.sequence || seq > upTo) continue;
    const p = JSON.parse(e.payload) as Record<string, string>;
    if (!['mint', 'elder.add', 'elder.remove', 'server.migrate'].includes(p.type)) continue;
    const bad = (why: string): never => {
      throw new Error(`Entry ${e.sequence}: ${why}`);
    };
    if (canonical(p) !== e.payload || sha256(e.payload) !== e.operation)
      bad('the operation is not the hash of its payload');
    if (
      p.economy !== start.economy ||
      BigInt(p.elders_version) !== eldersVersion ||
      executed.has(e.operation)
    )
      bad('the proposal does not belong here');
    const votes = (JSON.parse(e.signatures) as { key: string; signature: string }[]).filter(
      (v) =>
        elders.has(v.key) &&
        verify(
          payloads.vote({ economy: start.economy, elder: v.key, proposal: e.operation, vote: 'yes' }).payload,
          v.signature,
          v.key,
        ),
    );
    if (new Set(votes.map((v) => v.key)).size < majority(elders.size)) bad('not enough elders voted yes');
    if (p.type === 'mint') supply += BigInt(p.amount);
    else if (p.type === 'elder.add') {
      elders.add(p.elder);
      eldersVersion += 1n;
    } else if (p.type === 'elder.remove') {
      elders.delete(p.elder);
      eldersVersion += 1n;
    } else {
      epoch += 1n;
      home = p.server;
    }
    executed.add(e.operation);
  }
  return { elders, executed, supply, epoch, home, eldersVersion };
}

/** Continues across a squash: the checkpoint must be signed by most of the elders we already trust (frontend.md 7.3). */
export function stateFromCheckpoint(
  c: CheckpointDetail,
  kept: LedgerEntry[],
  start: EconomyState,
): EconomyState {
  const { fields } = readCheckpoint(c.id, c.payload);
  if (fields.economy !== start.economy) throw new Error('The checkpoint belongs to another economy');
  const trust = trustFrom(kept, start, BigInt(fields.sequence));
  const signers = countSigners(c.payload, start.economy, trust.elders, signaturesOf(c, 'checkpoint'));
  if (signers < majority(trust.elders.size))
    throw new Error(`Only ${signers} of the ${trust.elders.size} elders you trust signed this checkpoint`);
  const state = parseState(c.snapshot, {
    genesis: start.genesis,
    executed: trust.executed,
    home: trust.home,
  });
  const differs = compareCheckpoint(fields, state);
  if (differs.length) throw new Error(`The checkpoint's snapshot doesn't match ${differs.join(', ')}`);
  const sameElders =
    state.elders.size === trust.elders.size && [...state.elders].every((e) => trust.elders.has(e));
  if (
    !sameElders ||
    state.supply !== trust.supply ||
    state.epoch !== trust.epoch ||
    state.eldersVersion !== trust.eldersVersion
  )
    throw new Error("The checkpoint's snapshot doesn't match what the elders voted for");
  return state;
}
