import { useMutation, useQuery } from '@tanstack/react-query';
import { logos } from '@/shared/api/logos';
import { assertOnline, useOnline } from '@/shared/api/online';
import type { EconomyRow } from '@/shared/db/economies';
import { useEconomyStore } from '@/shared/stores/economy';
import { addEconomy, findEconomy, registerWallet, type FoundEconomy, type SyncProgress } from '@/shared/sync';

export const useFindEconomy = () =>
  useMutation({
    mutationFn: async (v: { id: string; server: string }) => {
      assertOnline();
      return { ...(await findEconomy(v.id, v.server)), asked: v.server };
    },
  });

export const useAddEconomy = (onProgress: (p: SyncProgress) => void) =>
  useMutation({
    mutationFn: ({ found, asked }: { found: FoundEconomy; asked: string }) =>
      addEconomy(found, asked, (p) => onProgress({ ...p })),
    onSuccess: (r) => useEconomyStore.getState().select(r.economy.id),
  });

export const useRegister = () =>
  useMutation({ mutationFn: (e: Pick<EconomyRow, 'id' | 'name'>) => registerWallet(e.id, e.name) });

export const useStats = (e: EconomyRow | undefined) => {
  const online = useOnline((s) => s.online);
  return useQuery({
    queryKey: ['economies', e?.id, 'stats'],
    queryFn: () => logos.stats((e as EconomyRow).home),
    enabled: !!e && online,
  });
};
export const useLatestCheckpoint = (e: EconomyRow | undefined) => {
  const online = useOnline((s) => s.online);
  return useQuery({
    queryKey: ['economies', e?.id, 'checkpoint'],
    queryFn: async () =>
      (await logos.checkpoints((e as EconomyRow).home, 'ratified', { limit: 1 }))[0] ?? null,
    enabled: !!e && online,
  });
};
/** Proposals still waiting for this elder's vote, for the list's "1 vote waiting". */
export const usePendingCount = (e: EconomyRow, elder: boolean) => {
  const online = useOnline((s) => s.online);
  return useQuery({
    queryKey: ['economies', e.id, 'pending'],
    queryFn: async () =>
      (await logos.proposals(e.home, 'pending')).filter((p) => Number(p.expires) > Date.now() / 1000).length,
    enabled: elder && online && e.status === 'ok',
  });
};
