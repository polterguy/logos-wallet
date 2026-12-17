import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { errorText } from '@/shared/api/errors';
import { biometricName, SigningCancelledError } from '@/shared/keys';
import { useToast } from '@/shared/stores/toast';
import { ActionButton } from './action-button';
import { ListCard, Row, type RowProps } from './rows';
import { Notice } from './notice';
import { Glass } from '@/shared/ui/glass';
import { AppIcon } from './app-icon';
import { Pressable } from '@/shared/ui/pressable';
import { Sheet } from '@/shared/ui/sheet';
import { BigAmount } from './status-screen';
import { Text } from '@/shared/ui/text';

export function useConfirmLabel(action = 'Confirm') {
  const name =
    useQuery({ queryKey: ['biometric'], queryFn: biometricName, staleTime: Infinity }).data ?? 'Face ID';
  return `${action} with ${name}`;
}

export type Review = {
  intro?: string;
  amount?: { value: string; symbol: string };
  after?: string;
  rows: Pick<RowProps, 'title' | 'subtitle' | 'icon' | 'mono'>[];
  note?: string;
  /** The exact text that will be signed. */
  payload?: string;
};

/** What is about to be signed, built from the app's own data. Used in the sheet and full screen. */
export function ReviewBody({ intro, amount, after, rows, note, payload }: Review) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {amount ? (
        <View className="items-center gap-1 py-2">
          {intro ? <Text variant="sub">{intro}</Text> : null}
          <BigAmount {...amount} />
          {after ? (
            <Text variant="sub" align="center">
              {after}
            </Text>
          ) : null}
        </View>
      ) : intro ? (
        <Text tone="ink2">{intro}</Text>
      ) : null}
      <ListCard>
        {rows.map((r) => (
          <Row key={r.title} {...r} />
        ))}
      </ListCard>
      <Notice tone="accent" icon="shield">
        {note ??
          "Your phone builds and signs this itself. The server can't change it or spend from your wallet."}
      </Notice>
      {payload ? (
        <Glass>
          <Pressable
            accessibilityLabel="Payload to be signed"
            accessibilityState={{ expanded: open }}
            scaleTo={0.99}
            onPress={() => setOpen(!open)}
          >
            <View className="min-h-touch flex-row items-center gap-2 px-3.5">
              <AppIcon name={open ? 'down' : 'chev'} size={16} />
              <Text variant="label" className="font-sans-semibold text-ink">
                Payload to be signed
              </Text>
            </View>
          </Pressable>
          {open ? (
            <Text variant="mono-sm" selectable className="px-3.5 pb-3.5">
              {payload}
            </Text>
          ) : null}
        </Glass>
      ) : null}
    </>
  );
}

export type SignSheetProps = Review & {
  open: boolean;
  onClose: () => void;
  title?: string;
  action?: string;
  onConfirm: () => Promise<unknown>;
  /** Called instead of an error toast: money actions end on a status screen. */ onError?: (
    e: unknown,
  ) => void;
};

/** Review, then sign. Confirming runs once; a refusal shakes the sheet and says why. */
export function SignSheet({
  open,
  onClose,
  title = 'Review and sign',
  action,
  onConfirm,
  onError,
  ...review
}: SignSheetProps) {
  const label = useConfirmLabel(action);
  const toast = useToast((s) => s.show);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } catch (e) {
      if (e instanceof SigningCancelledError || !onError) {
        setShake((n) => n + 1);
        toast(errorText(e), e instanceof SigningCancelledError ? 'info' : 'err');
      } else onError(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title={title} shake={shake}>
      <ReviewBody {...review} />
      <View className="gap-2.5">
        <ActionButton
          icon="finger"
          label={label}
          loading={busy}
          onPress={() => void confirm()}
          testID="confirm-sign"
        />
        <ActionButton label="Cancel" variant="secondary" disabled={busy} onPress={onClose} />
      </View>
    </Sheet>
  );
}
