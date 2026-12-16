import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { payloads, ZERO_HASH } from '@/core';
import { write } from '@/shared/api/client';
import { logos, type CheckpointDetail } from '@/shared/api/logos';
import { useOnline } from '@/shared/api/online';
import { getEntry, type EconomyRow } from '@/shared/db/economies';
import { getSetting, setSetting } from '@/shared/db/settings';
import {
  createDelegate,
  forgetDelegate,
  getDelegatePublicKey,
  getPublicKey,
  type KeyRef,
} from '@/shared/keys';
import { earn, signedCheckpoint } from '@/shared/lib/progress';
import { now } from '@/shared/lib/time';
import {
  compareCheckpoint,
  countSigners,
  keepArchive,
  readCheckpoint,
  signaturesOf,
  signPayload,
  stateAt,
  syncEconomy,
} from '@/shared/sync';

export type SignKind = 'checkpoint' | 'squash';
export type ToSign = {
  kind: SignKind;
  id: string;
  sequence: string;
  fields: ReturnType<typeof readCheckpoint>['fields'];
  signers: number;
  required: number;
  mine: boolean;
  /** Why this phone won't sign it, in plain words. Empty means it agrees. */
  problems: string[];
  previousSequence?: string;
};

const needed = (elders: number) => Math.floor(elders / 2) + 1;

/** The checks of SPEC 5 an elder must make before signing: same state, same ledger, and it extends the accepted chain. */
export async function checkBeforeSigning(
  economy: EconomyRow,
  detail: CheckpointDetail,
  ratified: { id: string; sequence: string; payload: string }[],
) {
  const { fields } = readCheckpoint(detail.id, detail.payload);
  const problems: string[] = [];
  if (fields.economy !== economy.id) problems.push('It belongs to another economy.');
  try {
    const differs = compareCheckpoint(fields, await stateAt(economy, BigInt(fields.sequence)));
    if (differs.length) problems.push(`Your phone computed something else: ${differs.join(', ')} differ.`);
  } catch (e) {
    problems.push(e instanceof Error ? e.message : 'This phone could not compute the state at that entry.');
  }
  let previousSequence: string | undefined;
  if (fields.previous !== ZERO_HASH) {
    const before = ratified.find((c) => c.id === fields.previous);
    const seen = before && readCheckpoint(before.id, before.payload).fields;
    const ours = seen && getEntry(economy.id, Number(seen.sequence));
    if (!seen || (ours && ours.hash !== seen.ledger_hash))
      problems.push("It doesn't extend a checkpoint you accepted.");
    previousSequence = seen?.sequence;
  } else if (ratified.some((c) => BigInt(c.sequence) < BigInt(fields.sequence)))
    problems.push('It skips the checkpoints ratified before it.');
  return { fields, problems, previousSequence };
}

export function useToSign(economy: EconomyRow | undefined) {
  const online = useOnline((s) => s.online);
  return useQuery({
    queryKey: ['elder', economy?.id, 'to-sign', economy?.head_hash],
    enabled: !!economy && economy.status === 'ok' && online,
    queryFn: async (): Promise<ToSign[]> => {
      const e = economy as EconomyRow;
      await syncEconomy(e.id);
      const all = await logos.checkpoints(e.home, undefined, { limit: 100 });
      const ratified = all.filter((c) => c.status === 'ratified');
      const me = getPublicKey();
      const out: ToSign[] = [];
      for (const c of all) {
        const kind: SignKind | undefined =
          c.status === 'pending' ? 'checkpoint' : c.squash === 'requested' ? 'squash' : undefined;
        if (!kind) continue;
        const detail = await logos.checkpoint(e.home, c.id);
        const at = await checkBeforeSigning(
          e,
          detail,
          ratified.filter((r) => r.id !== c.id),
        );
        const state =
          kind === 'squash'
            ? (await stateAt(e, BigInt(e.head_seq))).elders
            : new Set((JSON.parse(detail.snapshot) as { elders: string[] }).elders);
        const payload =
          kind === 'squash' ? payloads.squash({ economy: e.id, checkpoint: c.id }).payload : detail.payload;
        out.push({
          kind,
          id: c.id,
          sequence: c.sequence,
          fields: at.fields,
          problems: at.problems,
          previousSequence: at.previousSequence,
          signers: countSigners(payload, e.id, state, signaturesOf(detail, kind)),
          required: needed(state.size),
          mine: detail.signatures.some((s) => s.kind === kind && s.elder === me),
        });
      }
      return out;
    },
  });
}

export type Signed = { xp: number; done: boolean };

/** Signs what this phone built from its own check, with the main key or the delegate. */
export function useSign(economy: EconomyRow) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ item, delegate }: { item: ToSign; delegate?: boolean }): Promise<Signed> => {
      if (item.problems.length) throw new Error(item.problems[0]);
      const elder = getPublicKey() as string;
      const squash = item.kind === 'squash';
      const built = squash
        ? payloads.squash({ economy: economy.id, checkpoint: item.id })
        : payloads.checkpoint(item.fields);
      if (!squash && built.id !== item.id) throw new Error('The checkpoint changed. Open it again.');
      const ref: KeyRef = delegate ? { kind: 'delegate', economy: economy.id } : { kind: 'main' };
      const { signature, key } = await signPayload(
        built,
        squash ? 'Sign the squash' : 'Sign the checkpoint',
        ref,
      );
      await write(economy, squash ? 'squash-signatures' : 'checkpoint-signatures', {
        checkpoint: item.id,
        elder,
        signature,
        ...(delegate ? { delegate: key } : {}),
      });
      return { xp: squash ? 0 : signedCheckpoint(item.id), done: item.signers + 1 >= item.required };
    },
    onSettled: async () => {
      await client.invalidateQueries({ queryKey: ['elder', economy.id] });
      void client.invalidateQueries({ queryKey: ['ledger', economy.id] });
      void client.invalidateQueries({ queryKey: ['governance', economy.id, 'to-sign'] });
    },
  });
}

export const useKeepArchive = (economy: EconomyRow) =>
  useMutation({ mutationFn: (checkpoint: string) => keepArchive(economy, checkpoint) });

/* Delegate keys. */

export const autoSign = (economy: string) => getSetting(`auto-sign:${economy}`) === 'on';
export const setAutoSign = (economy: string, on: boolean) =>
  setSetting(`auto-sign:${economy}`, on ? 'on' : 'off');

export type DelegateView = {
  current: string | null;
  nonce: bigint;
  /** This phone holds that delegate's private key. */ here: boolean;
  madeAt?: number;
};

export function useDelegate(economy: EconomyRow | undefined) {
  const online = useOnline((s) => s.online);
  return useQuery({
    queryKey: ['elder', economy?.id, 'delegate'],
    enabled: !!economy && online,
    queryFn: async (): Promise<DelegateView> => {
      const e = economy as EconomyRow;
      const d = await logos.delegate(e.home, getPublicKey() as string);
      const here = !!d.delegate && d.delegate === getDelegatePublicKey(e.id);
      return {
        current: d.delegate,
        nonce: BigInt(d.nonce),
        here,
        madeAt: here ? Number(getSetting(`delegate-at:${e.id}`)) || undefined : undefined,
      };
    },
  });
}

/** Makes a new delegate key, has the main key approve it, and only then puts it in use. */
export function useReplaceDelegate(economy: EconomyRow) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const wallet = getPublicKey() as string;
      const { nonce } = await logos.delegate(economy.home, wallet);
      const fresh = await createDelegate(economy.id);
      try {
        const built = payloads.delegate({
          economy: economy.id,
          wallet,
          delegate: fresh.publicKey,
          nonce: (BigInt(nonce) + 1n).toString(),
        });
        const { signature } = await signPayload(built, 'Approve the delegate key');
        await write(economy, 'delegates', {
          wallet,
          delegate: fresh.publicKey,
          nonce: built.fields.nonce,
          signature,
        });
      } catch (e) {
        fresh.discard();
        throw e;
      }
      await fresh.activate();
      setSetting(`delegate-at:${economy.id}`, String(now()));
      return { xp: earn('delegate') };
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['elder', economy.id, 'delegate'] }),
  });
}

export function useRevokeDelegate(economy: EconomyRow) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const wallet = getPublicKey() as string;
      const { nonce } = await logos.delegate(economy.home, wallet);
      const built = payloads.revoke({ economy: economy.id, wallet, nonce: (BigInt(nonce) + 1n).toString() });
      const { signature } = await signPayload(built, 'Revoke the delegate key');
      await write(economy, 'delegates', { wallet, nonce: built.fields.nonce, signature });
      setAutoSign(economy.id, false);
      await forgetDelegate(economy.id);
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['elder', economy.id, 'delegate'] }),
  });
}
