import { File, Paths } from 'expo-file-system';
import { applyEntry, type EconomyState, type LedgerEntry } from '@/core';
import { parseResponse } from '@/shared/api/client';
import { logos, type CheckpointDetail } from '@/shared/api/logos';
import { saveArchive, type ArchiveRow } from '@/shared/db/archives';
import { getEntry, listEntries, type EconomyRow } from '@/shared/db/economies';
import { now } from '@/shared/lib/time';
import {
  compareCheckpoint,
  countSigners,
  readCheckpoint,
  stateFromCheckpoint,
  type SignatureLike,
} from './checkpoints';
import { verifiedState } from './engine';

type Exported = {
  id: string;
  sequence: string;
  payload: string;
  snapshot?: string;
  signatures: (SignatureLike & { kind?: string })[];
};
type Archive = {
  format: string;
  economy: string;
  compacted_to: string;
  checkpoint?: Exported;
  entries: LedgerEntry[];
  state: string;
  state_hash: string;
  target: Exported;
};

const breathe = () => new Promise<void>((r) => setTimeout(r, 0));

/** Replays entries in slices, so the screen stays alive. */
export async function replaySlices(
  entries: LedgerEntry[],
  start?: EconomyState,
  onStep?: (done: number, total: number) => void,
): Promise<EconomyState> {
  let state = start;
  let slice = Date.now();
  for (const [i, e] of entries.entries()) {
    state = applyEntry(state, e);
    if (Date.now() - slice > 12) {
      onStep?.(i + 1, entries.length);
      await breathe();
      slice = Date.now();
    }
  }
  if (!state) throw new Error('There are no entries to replay');
  return state;
}

/** The state this phone computes at an earlier entry, from the entries it verified itself. */
export async function stateAt(economy: EconomyRow, sequence: bigint): Promise<EconomyState> {
  const head = verifiedState(economy.id);
  if (head?.head.sequence === sequence) return head;
  if (!head || head.head.sequence < sequence)
    throw new Error('This phone has not verified that entry yet. Sync first.');
  if (economy.trusted_from !== 'genesis')
    throw new Error(
      `This phone trusts the elders' checkpoint at entry ${economy.trusted_from.split(':')[1]}, so it can't recompute an earlier state.`,
    );
  return replaySlices(listEntries(economy.id).filter((e) => BigInt(e.sequence) <= sequence));
}

const asDetail = (c: Exported): CheckpointDetail => ({
  id: c.id,
  sequence: String(c.sequence),
  payload: c.payload,
  previous: null,
  status: 'ratified',
  squash: 'done',
  created: null,
  snapshot: c.snapshot ?? '',
  signatures: c.signatures.map((s) => ({ kind: 'checkpoint', elder: s.elder, signature: s.signature })),
  delegations: c.signatures.flatMap((s) =>
    s.delegation
      ? [{ kind: 'checkpoint', elder: s.elder, ...s.delegation, nonce: String(s.delegation.nonce) }]
      : [],
  ),
});

/** Verifies a logos-archive/1 without the server (SPEC 6.1): replay to the target, compare it, count its signatures. */
export async function verifyArchive(
  text: string,
  economy: EconomyRow,
  onStep?: (done: number, total: number) => void,
): Promise<{ from: string; to: string; checkpoint: string; state: EconomyState }> {
  const a = parseResponse(text) as Archive;
  if (a?.format !== 'logos-archive/1' || !Array.isArray(a.entries) || !a.target)
    throw new Error("This isn't a LOGOS archive.");
  if (a.economy !== economy.id) throw new Error('This archive belongs to another economy.');
  const target = readCheckpoint(a.target.id, a.target.payload).fields;
  const compacted = BigInt(a.compacted_to);
  let state: EconomyState;
  if (compacted < 0n) state = await replaySlices(a.entries, undefined, onStep);
  else {
    if (!a.checkpoint || BigInt(a.checkpoint.sequence) !== compacted)
      throw new Error('The archive has no checkpoint for where it starts.');
    const start = applyEntry(undefined, a.entries[0]);
    const base = stateFromCheckpoint(asDetail(a.checkpoint), a.entries, start);
    state = await replaySlices(
      a.entries.filter((e) => BigInt(e.sequence) > compacted),
      base,
      onStep,
    );
  }
  if (state.economy !== economy.id) throw new Error('This archive belongs to another economy.');
  const differs = compareCheckpoint(target, state);
  if (differs.length)
    throw new Error(`The archive doesn't lead to its checkpoint: ${differs.join(', ')} differ.`);
  const signers = countSigners(a.target.payload, economy.id, state.elders, a.target.signatures);
  if (signers < Math.floor(state.elders.size / 2) + 1)
    throw new Error(`Only ${signers} of ${state.elders.size} elders signed the archive's checkpoint.`);
  // It must also be the history this phone already accepted.
  const ours = getEntry(economy.id, Number(target.sequence));
  if (ours && ours.hash !== target.ledger_hash)
    throw new Error('This archive is a different history from the one you accepted.');
  return {
    from: compacted < 0n ? '0' : (compacted + 1n).toString(),
    to: target.sequence,
    checkpoint: a.target.id,
    state,
  };
}

/** Downloads, verifies and keeps an archive. Nothing is saved unless it checks out. */
export async function keepArchive(
  economy: EconomyRow,
  checkpoint: string,
  onStep?: (done: number, total: number) => void,
): Promise<ArchiveRow & { size: number }> {
  const text = await logos.archive(economy.home, checkpoint);
  const v = await verifyArchive(text, economy, onStep);
  if (v.checkpoint !== checkpoint) throw new Error('The server sent the archive of another checkpoint.');
  const file = new File(Paths.document, `logos-archive-${economy.symbol}-${v.from}-${v.to}.json`);
  file.writeSync(text);
  const row: ArchiveRow = {
    economy: economy.id,
    checkpoint,
    from_seq: v.from,
    to_seq: v.to,
    file_uri: file.uri,
    verified_at: now(),
  };
  saveArchive(row);
  return { ...row, size: text.length };
}

export const readArchive = (a: ArchiveRow) => {
  const file = new File(a.file_uri);
  return file.exists ? { text: file.textSync(), size: file.size ?? 0 } : undefined;
};
