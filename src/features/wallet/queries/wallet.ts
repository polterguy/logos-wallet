import { useMutation, useQueries, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { payloads } from '@/core';
import { logos } from '@/shared/api/logos';
import { useOnline } from '@/shared/api/online';
import { listEntries, type EconomyRow } from '@/shared/db/economies';
import { useEconomies } from '@/shared/db/hooks';
import { getPublicKey } from '@/shared/keys';
import { money } from '@/shared/lib/format';
import { now } from '@/shared/lib/time';
import { usePreferences } from '@/shared/stores/preferences';
import {
  balanceSeries,
  convert,
  submit,
  syncEconomy,
  usePairs,
  verifiedState,
  walletHistory,
  walletIn,
  type HistoryItem,
} from '@/shared/sync';
import { portfolio, type Holding, type Range } from '../lib/portfolio';

/** One row per economy this key is registered in, with its balance and its value (frontend.md 10.1). */
export function useHoldings() {
  const economies = useEconomies();
  const { pairs } = usePairs();
  const valueIn = usePreferences((s) => s.valueIn);
  const list = useMemo(() => economies.data ?? [], [economies.data]);
  const home = list.find((e) => e.id === valueIn) ?? list[0];
  const key = getPublicKey();
  const books = useQueries({
    queries: list.map((e) => ({
      queryKey: ['wallet', e.id, 'holding', e.head_hash, key],
      staleTime: Infinity,
      queryFn: () => {
        const mine = walletIn(verifiedState(e.id), key);
        const history = walletHistory(listEntries(e.id), key ?? '');
        return {
          registered: mine.registered,
          elder: mine.elder,
          balance: mine.balance,
          history,
          series: balanceSeries(history, mine.balance, now()),
        };
      },
    })),
    combine: (r) => ({ data: r.map((q) => q.data), isLoading: r.some((q) => q.isLoading) }),
  });
  return useMemo(() => {
    const holdings: Holding[] = [];
    const recent: { economy: EconomyRow; item: HistoryItem }[] = [];
    list.forEach((economy, i) => {
      const b = books.data[i];
      if (!b?.registered || !home) return;
      holdings.push({
        economy,
        balance: b.balance,
        series: b.series,
        elder: b.elder,
        value: convert(b.balance, economy, home, pairs),
      });
      recent.push(...b.history.filter((h) => h.kind !== 'joined').map((item) => ({ economy, item })));
    });
    recent.sort((a, b) => (b.item.time ?? 0) - (a.item.time ?? 0) || b.item.sequence - a.item.sequence);
    return {
      home,
      holdings,
      recent,
      pairs,
      economies: list,
      isLoading: economies.isLoading || books.isLoading,
    };
  }, [list, books, home, pairs, economies.isLoading]);
}

export const usePortfolio = (h: ReturnType<typeof useHoldings>, range: Range) =>
  useMemo(() => (h.home ? portfolio(h.holdings, h.home, h.pairs, range, now()) : undefined), [h, range]);

export function useHistory(economy: EconomyRow | undefined) {
  const key = getPublicKey();
  return useQuery({
    queryKey: ['wallet', economy?.id, 'history', economy?.head_hash, key],
    enabled: !!economy && !!key,
    staleTime: Infinity,
    queryFn: () => walletHistory(listEntries((economy as EconomyRow).id), key as string).reverse(),
  });
}

export type Draft = { economy: EconomyRow; recipient: string; amount: string };

/** Catches up with the ledger, then builds the transfer from what this phone verified: never from a server's numbers. */
export const usePrepareTransfer = () =>
  useMutation({
    mutationFn: async ({ economy, recipient, amount }: Draft) => {
      const { economy: fresh } = await syncEconomy(economy.id);
      const state = verifiedState(economy.id);
      const mine = walletIn(state);
      if (!mine.registered) throw new Error(`Your wallet isn't registered in ${economy.name} yet.`);
      if (!state?.wallets.has(recipient))
        throw new Error(`That wallet isn't registered in ${economy.name}, so it can't be paid there.`);
      if (BigInt(amount) > mine.balance)
        throw new Error(`You have ${money(mine.balance, economy)}. Lower the amount.`);
      const built = payloads.transfer({
        economy: economy.id,
        sender: getPublicKey() as string,
        recipient,
        amount,
        nonce: (mine.nonce + 1n).toString(),
      });
      return { built, economy: fresh, balance: mine.balance };
    },
  });

export const useTransfer = () =>
  useMutation({
    mutationFn: (p: { built: ReturnType<typeof payloads.transfer>; economy: EconomyRow; prompt: string }) =>
      submit(p.economy.id, 'transfers', p.built, p.prompt),
  });

/** What is waiting for this person, for the bell. Nothing here comes from a push service: there is none. */
export function useWaiting() {
  const { holdings } = useHoldings();
  const online = useOnline((s) => s.online);
  const elderIn = holdings.filter((h) => h.elder && h.economy.status === 'ok');
  return useQueries({
    queries: elderIn.map((h) => ({
      queryKey: ['wallet', h.economy.id, 'waiting'],
      enabled: online,
      queryFn: async () => {
        const open = (await logos.proposals(h.economy.home, 'pending')).filter(
          (p) => Number(p.expires) > now(),
        );
        const votes = await Promise.all(open.slice(0, 10).map((p) => logos.proposal(h.economy.home, p.id)));
        const key = getPublicKey();
        return {
          economy: h.economy,
          votes: votes.filter((p) => !p.votes.some((v) => v.elder === key)).length,
        };
      },
    })),
    combine: (r) => r.flatMap((q) => (q.data?.votes ? [q.data] : [])),
  });
}
