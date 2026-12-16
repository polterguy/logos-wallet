import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import type { EconomyState } from '@/core';
import { logos } from '@/shared/api/logos';
import { pollEvery, useOnline } from '@/shared/api/online';
import type { EconomyRow } from '@/shared/db/economies';
import { getPublicKey } from '@/shared/keys/public-key';
import { isUnreachable, syncEconomy, verifiedState } from './engine';

/** The state this phone verified. Every balance on screen comes from here, never straight from a server. */
export function useVerifiedState(id: string | undefined): EconomyState | undefined {
  return (
    useQuery({
      queryKey: ['state', id],
      queryFn: () => verifiedState(id ?? '') ?? null,
      enabled: !!id,
      staleTime: Infinity,
      retry: false,
    }).data ?? undefined
  );
}

export type MyWallet = {
  registered: boolean;
  balance: bigint;
  nonce: bigint;
  reserved: bigint;
  elder: boolean;
};
export function walletIn(state: EconomyState | undefined, key = getPublicKey()): MyWallet {
  const w = key ? state?.wallets.get(key) : undefined;
  let reserved = 0n;
  for (const l of state?.locks.values() ?? []) if (l.sender === key) reserved += BigInt(l.amount);
  return {
    registered: !!w,
    balance: w?.balance ?? 0n,
    nonce: w?.nonce ?? 0n,
    reserved,
    elder: !!key && !!state?.elders.has(key),
  };
}
export function useMyWallet(id: string | undefined): MyWallet {
  const state = useVerifiedState(id);
  return useMemo(() => walletIn(state), [state]);
}

/**
 * Keeps one economy fresh while its screen is open: a light look at the wallet, then a real sync only when something
 * moved (frontend.md 7.4).
 */
export function useFollow(economy: EconomyRow | undefined, everyMs: number | false = false) {
  const online = useOnline((s) => s.online);
  const q = useQuery({
    queryKey: ['follow', economy?.id],
    enabled: !!economy && economy.status === 'ok' && online,
    refetchInterval: everyMs === false ? false : pollEvery(everyMs),
    retry: false,
    staleTime: 5000,
    queryFn: async () => {
      const e = economy as EconomyRow;
      const key = getPublicKey();
      const mine = walletIn(verifiedState(e.id));
      if (key && mine.registered && Date.now() / 1000 - e.verified_at < 300) {
        const w = await logos.wallet(e.home, key);
        if (w && w.balance === mine.balance.toString() && w.nonce === mine.nonce.toString())
          return { at: Date.now() };
      }
      await syncEconomy(e.id);
      return { at: Date.now() };
    },
  });
  return { unreachable: !!q.error && isUnreachable(q.error), error: q.error, refresh: () => q.refetch() };
}
