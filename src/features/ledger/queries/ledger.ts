import { useMutation, useQuery } from '@tanstack/react-query';
import { logos } from '@/shared/api/logos';
import { assertOnline, pollEvery, useOnline } from '@/shared/api/online';
import { getEntry, type EconomyRow } from '@/shared/db/economies';
import {
  compareCheckpoint,
  countSigners,
  fullCheck,
  readCheckpoint,
  signaturesOf,
  syncEconomy,
  verifiedState,
  type SyncProgress,
} from '@/shared/sync';

/** Asks for anything after our head every four seconds, and verifies it before it shows (frontend.md 7.4). */
export function useLiveLedger(e: EconomyRow | undefined) {
  const online = useOnline((s) => s.online);
  return useQuery({
    queryKey: ['ledger', e?.id, 'live'],
    enabled: !!e && e.status === 'ok' && online,
    refetchInterval: pollEvery(4000),
    retry: false,
    queryFn: async () => {
      const economy = e as EconomyRow;
      const head = verifiedState(economy.id)?.head.sequence ?? -1n;
      const next = await logos.ledger(economy.home, head.toString(), 1);
      if (next.length) await syncEconomy(economy.id);
      return { at: Date.now() };
    },
  });
}

export const useFullCheck = (onProgress: (p: SyncProgress) => void) =>
  useMutation({
    mutationFn: async (id: string) => {
      assertOnline();
      return fullCheck(id, (p) => onProgress({ ...p }));
    },
  });

export type CheckpointView = {
  id: string;
  sequence: string;
  status: 'pending' | 'ratified' | 'superseded';
  squash: string;
  created: string | null;
  signers: number;
  elders: number;
  /** undefined: this phone can't compare it, because it doesn't hold that entry. */
  matches?: boolean;
};

/** Checkpoints with their signatures counted here, and their ledger hash compared with the entry this phone verified. */
export function useCheckpoints(e: EconomyRow | undefined) {
  const online = useOnline((s) => s.online);
  return useQuery({
    queryKey: ['ledger', e?.id, 'checkpoints'],
    enabled: !!e && online,
    queryFn: async (): Promise<CheckpointView[]> => {
      const economy = e as EconomyRow;
      const list = (await logos.checkpoints(economy.home, undefined, { limit: 25 })).filter(
        (c) => c.status !== 'superseded',
      );
      return Promise.all(
        list.map(async (c) => {
          const detail = await logos.checkpoint(economy.home, c.id);
          const { fields } = readCheckpoint(detail.id, detail.payload);
          const elders = new Set((JSON.parse(detail.snapshot) as { elders: string[] }).elders);
          const state = verifiedState(economy.id);
          const ours =
            state?.head.sequence.toString() === fields.sequence
              ? compareCheckpoint(fields, state).length === 0
              : undefined;
          const entry = getEntry(economy.id, Number(fields.sequence));
          return {
            id: c.id,
            sequence: c.sequence,
            status: c.status,
            squash: c.squash ?? 'none',
            created: c.created,
            elders: elders.size,
            signers: countSigners(detail.payload, economy.id, elders, signaturesOf(detail, 'checkpoint')),
            matches: ours ?? (entry ? entry.hash === fields.ledger_hash : undefined),
          };
        }),
      );
    },
  });
}

/** Asks a copy of the economy which of two histories it holds. It only reads, and proves nothing by itself. */
export const useAskReplica = () =>
  useMutation({
    mutationFn: async (v: { id: string; server: string; entry: string; accepted: string; shown: string }) => {
      const info = await logos.economy(v.server);
      if (info.id !== v.id) throw new Error('That server holds a different economy.');
      const [found] = await logos.ledger(v.server, (BigInt(v.entry) - 1n).toString(), 1);
      if (!found || String(found.sequence) !== v.entry) return 'missing' as const;
      return found.hash === v.accepted
        ? ('yours' as const)
        : found.hash === v.shown
          ? ('theirs' as const)
          : ('neither' as const);
    },
  });
