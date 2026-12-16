import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { logos } from '@/shared/api/logos';
import { assertOnline, pollEvery, useOnline } from '@/shared/api/online';
import { getEconomy } from '@/shared/db/economies';
import { getSetting, setSetting } from '@/shared/db/settings';
import { isOpen, type TradeRow } from '@/shared/db/trades';
import type { DealLink } from '@/shared/lib/deal';
import { checkTheirLock, hasPendingMint } from '../lib/check';
import {
  advance,
  claimAsMaker,
  lockFirst,
  lockSecond,
  locksOf,
  prepareDeal,
  prepareSecondLock,
  type DealTerms,
  type Draft,
} from '../lib/engine';

export const usePendingMint = (home: string | undefined) => {
  const online = useOnline((s) => s.online);
  return useQuery({
    queryKey: ['exchange', 'pending-mint', home],
    queryFn: () => hasPendingMint(home as string),
    enabled: !!home && online,
    refetchInterval: 30_000,
  });
};

export const usePrepareDeal = () =>
  useMutation({ mutationFn: (t: DealTerms) => (assertOnline(), prepareDeal(t)) });
export const useLockFirst = () => useMutation({ mutationFn: (d: Draft) => lockFirst(d) });

/** Alice's lock, checked again every few seconds while Bob is looking at it. */
export const useTheirLock = (deal: DealLink | undefined) => {
  const online = useOnline((s) => s.online);
  const ready = !!deal && !!getEconomy(deal.give_economy) && !!getEconomy(deal.get_economy);
  return useQuery({
    queryKey: ['exchange', 'check', deal?.hashlock],
    enabled: ready && online,
    refetchInterval: pollEvery(15_000),
    retry: false,
    queryFn: () => checkTheirLock(deal as DealLink, 'taker', (deal as DealLink).taker_expires_max),
  });
};
export const usePrepareSecondLock = () =>
  useMutation({ mutationFn: (d: DealLink) => (assertOnline(), prepareSecondLock(d)) });
export const useLockSecond = () =>
  useMutation({ mutationFn: (v: { deal: DealLink; built: Draft['built'] }) => lockSecond(v.deal, v.built) });

/**
 * Watches an open trade: a light look at both locks every five seconds, and a real sync and step only when one of them
 * changed or a deadline passed (frontend.md 7.4).
 */
export function useWatchTrade(t: TradeRow | null | undefined) {
  const client = useQueryClient();
  const online = useOnline((s) => s.online);
  return useQuery({
    queryKey: ['exchange', 'watch', t?.hashlock],
    enabled: !!t && isOpen(t) && online,
    refetchInterval: pollEvery(5000),
    retry: false,
    queryFn: async () => {
      const trade = t as TradeRow;
      const homes = [getEconomy(trade.my_economy)?.home, getEconomy(trade.their_economy)?.home];
      const seen = await Promise.all(
        homes.map((h) => (h ? logos.locks(h, { hashlock: trade.hashlock }) : [])),
      );
      const key = seen
        .flat()
        .map((l) => l.id + l.status)
        .sort()
        .join();
      const locks = locksOf(trade);
      const known = [locks.mine, locks.theirs]
        .flatMap((l) => (l ? [l.id + l.status] : []))
        .sort()
        .join();
      const late = [locks.mine, locks.theirs].some(
        (l) => l?.status === 'locked' && Number(l.expires) < Date.now() / 1000,
      );
      if (
        key !== known ||
        late ||
        trade.status === 'preparing' ||
        (trade.role === 'maker' && trade.status === 'waiting' && locks.theirs)
      ) {
        await advance(trade.hashlock);
        void client.invalidateQueries({ queryKey: ['db', 'trades'] });
      }
      return { at: Date.now() };
    },
  });
}

export const useClaim = () =>
  useMutation({ mutationFn: (hashlock: string) => (assertOnline(), claimAsMaker(hashlock)) });
/** For the buttons: refund, or finish what a lost connection left open. */
export const useAdvance = () =>
  useMutation({ mutationFn: (hashlock: string) => (assertOnline(), advance(hashlock)) });

const watched = (): string[] => JSON.parse(getSetting('watched-pairs') ?? '[]') as string[];
export const isWatched = (pair: string) => watched().includes(pair);
export function toggleWatched(pair: string): boolean {
  const on = !isWatched(pair);
  setSetting(
    'watched-pairs',
    JSON.stringify(on ? [...watched(), pair] : watched().filter((p) => p !== pair)),
  );
  return on;
}
export const markDealShared = (hashlock: string, at: number) =>
  setSetting(`deal-shared:${hashlock}`, String(at));
export const dealSharedAt = (hashlock: string) => Number(getSetting(`deal-shared:${hashlock}`)) || undefined;
