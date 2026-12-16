import { useEffect } from 'react';
import { watchConnection } from '@/shared/api/online';
import { getPublicKey } from '@/shared/keys/public-key';
import { hostOf } from '@/shared/lib/format';
import { earn } from '@/shared/lib/progress';
import { verifiedToday } from '@/shared/lib/streak';
import { useSession } from '@/shared/stores/session';
import { useToast } from '@/shared/stores/toast';
import { onAccepted, syncAll } from './engine';
import { finishRestore } from './restore';

/** What runs once for the whole app: the connection, the first sync after unlocking, and what a checked ledger earns. */
export function useStartup() {
  const unlocked = useSession((s) => s.unlocked);
  useEffect(() => watchConnection(), []);
  useEffect(
    () =>
      onAccepted(({ economy, state, movedTo }) => {
        verifiedToday();
        const key = getPublicKey();
        if (key && state.elders.has(key)) earn('elder');
        if (key && state.genesis.founder === key) earn('founder');
        if (movedTo) useToast.getState().show(`${economy.name} moved to ${hostOf(movedTo)}`, 'info');
      }),
    [],
  );
  useEffect(() => {
    if (!unlocked || !getPublicKey()) return;
    void finishRestore().then(() => syncAll());
  }, [unlocked]);
}
