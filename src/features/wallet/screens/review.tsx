import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { SigningCancelledError } from '@/shared/keys';
import { errorText } from '@/shared/api/errors';
import { getEconomy } from '@/shared/db/economies';
import { useNames } from '@/shared/db/hooks';
import { money } from '@/shared/lib/format';
import { useEconomyStore } from '@/shared/stores/economy';
import { useToast } from '@/shared/stores/toast';
import {
  ActionButton,
  EmptyState,
  goBack,
  Notice,
  ReviewBody,
  Screen,
  SkeletonRows,
  useConfirmLabel,
} from '@/shared/ui';
import { reviewOf } from '../lib/review';
import { showNotSent, showSent } from '../lib/outcome';
import { usePrepareTransfer, useTransfer } from '../queries/wallet';

/** Full-screen review for a scanned payment request. Its amount and recipient came from a code, so they are checked here. */
export function ReviewScreen({ to, economyId, amount }: { to: string; economyId: string; amount?: string }) {
  const economy = getEconomy(economyId);
  const names = useNames();
  const select = useEconomyStore((s) => s.select);
  const toast = useToast((s) => s.show);
  const prepare = usePrepareTransfer();
  const transfer = useTransfer();
  const label = useConfirmLabel();
  const [busy, setBusy] = useState(false);
  const own = to === names.me;

  useEffect(() => {
    if (!economy || own) return;
    select(economy.id);
    // No amount in the code: the person types it on the Send screen.
    if (!amount) router.replace(`/wallet/send?key=${encodeURIComponent(to)}`);
    else prepare.mutate({ economy, recipient: to, amount });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!economy || own)
    return (
      <Screen
        title="Review and sign"
        back
        footer={<ActionButton label="Back" variant="secondary" onPress={goBack} />}
      >
        <EmptyState icon="alert" title={own ? 'That’s your own code' : 'You haven’t joined this economy'}>
          {own
            ? 'Someone else has to scan it to pay you.'
            : 'Ask for the economy’s own QR code and add it first. Then scan this payment again.'}
        </EmptyState>
      </Screen>
    );

  const ready = prepare.data;
  const confirm = async () => {
    if (!ready) return;
    setBusy(true);
    try {
      showSent(
        await transfer.mutateAsync({
          built: ready.built,
          economy,
          prompt: `Send ${money(ready.built.fields.amount, economy)}`,
        }),
      );
    } catch (e) {
      if (e instanceof SigningCancelledError) toast(errorText(e), 'info');
      else showNotSent(e, { economy, to, amount: ready.built.fields.amount });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen
      title="Review and sign"
      back
      footer={
        <>
          <ActionButton
            icon="finger"
            label={label}
            disabled={!ready}
            loading={busy}
            onPress={() => void confirm()}
            testID="confirm-sign"
          />
          <ActionButton label="Cancel" variant="secondary" disabled={busy} onPress={goBack} />
        </>
      }
    >
      {ready ? (
        <ReviewBody {...reviewOf(ready.built, economy, names.of(to))} />
      ) : prepare.isError ? (
        <Notice tone="danger" icon="alert" title="This can’t be paid">
          {errorText(prepare.error)}
        </Notice>
      ) : (
        <SkeletonRows />
      )}
    </Screen>
  );
}
