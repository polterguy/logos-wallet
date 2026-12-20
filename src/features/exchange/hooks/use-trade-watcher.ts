import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { listTrades } from '@/shared/db/trades';
import { useSession } from '@/shared/stores/session';
import { useToast } from '@/shared/stores/toast';
import { onAccepted } from '@/shared/sync';
import { adoptStrayLocks, advanceAll } from '../lib/engine';

const TASK = 'logos-trades';

/** Claims and refunds that need no key. The maker's first claim needs Face ID, so it waits for the person. */
TaskManager.defineTask(TASK, async () => {
  try {
    await advanceAll();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

const SAY = {
  complete: ['Trade complete · both sides done', 'ok'],
  refunded: ['A trade ran out · your half is back', 'info'],
  claimable: ['A trade is ready to claim', 'warn'],
  one_sided: ['A trade settled on one side only · evidence kept', 'err'],
} as const;

/** Moves open trades along when the app opens or comes back, and asks the OS for background time (best effort). */
export function useTradeWatcher() {
  const unlocked = useSession((s) => s.unlocked);
  const open = listTrades().length > 0;
  useEffect(() => {
    if (!unlocked) return;
    const run = () =>
      advanceAll().then(
        ({ changed }) => {
          const last = changed.at(-1)?.status;
          if (last && last in SAY) {
            const [text, tone] = SAY[last as keyof typeof SAY];
            useToast.getState().show(text, tone);
          }
        },
        () => undefined,
      );
    void run();
    const sub = AppState.addEventListener('change', (s) => void (s === 'active' && run()));
    return () => sub.remove();
  }, [unlocked]);
  // A lock of mine that no trade follows is picked up as soon as a ledger shows it.
  useEffect(() => onAccepted(() => adoptStrayLocks()), []);
  useEffect(() => {
    if (open) void BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 }).catch(() => undefined);
  }, [open]);
}
