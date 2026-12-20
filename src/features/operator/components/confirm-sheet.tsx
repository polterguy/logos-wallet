import { errorText } from '@/shared/api/errors';
import { useToast } from '@/shared/stores/toast';
import { ActionButton, Sheet, Text } from '@/shared/ui';

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  text: string;
  action: string;
  danger?: boolean;
  busy: boolean;
  run: () => Promise<string | undefined>;
};

/** Every operator action: say what it does, confirm, then a toast with what happened. */
export function ConfirmSheet({ open, onClose, title, text, action, danger, busy, run }: Props) {
  const toast = useToast((s) => s.show);
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <Text tone="ink2">{text}</Text>
      <ActionButton
        label={action}
        variant={danger ? 'destructive' : 'default'}
        loading={busy}
        onPress={() =>
          void run().then(
            (done) => {
              onClose();
              if (done) toast(done);
            },
            (e: unknown) => toast(errorText(e), 'err'),
          )
        }
      />
      <ActionButton label="Cancel" variant="secondary" disabled={busy} onPress={onClose} />
    </Sheet>
  );
}
