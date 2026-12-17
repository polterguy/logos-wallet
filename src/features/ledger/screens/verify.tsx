import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { errorText } from '@/shared/api/errors';
import type { EconomyRow } from '@/shared/db/economies';
import { useCurrentEconomy } from '@/shared/db/hooks';
import { plural } from '@/shared/lib/format';
import { ago } from '@/shared/lib/time';
import { useToast } from '@/shared/stores/toast';
import { LedgerAlertError, type SyncProgress } from '@/shared/sync';
import {
  ActionButton,
  Card,
  CheckLine,
  EmptyState,
  AppIcon,
  IconButton,
  ListCard,
  Notice,
  Row,
  Screen,
  SyncSteps,
  Text,
} from '@/shared/ui';
import { AlertView } from '../components/alert-view';
import { useCheckpoints, useFullCheck } from '../queries/ledger';
import { spacedHash } from '../lib/words';

export function VerifyScreen({ switcher }: { switcher?: ReactNode }) {
  const economy = useCurrentEconomy();
  const [progress, setProgress] = useState<SyncProgress>();
  const check = useFullCheck(setProgress);
  const toast = useToast((s) => s.show);
  if (!economy)
    return (
      <Screen title="Verify" back>
        <EmptyState icon="shield" title="Join an economy first" />
      </Screen>
    );
  const run = () => {
    setProgress(undefined);
    check.mutate(economy.id, {
      onSuccess: (r) => toast(`${plural(r.added, 'entry', 'entries')} checked again · everything matches`),
      // A ledger that failed has its own screen; anything else is a connection problem.
      onError: (e) => (e instanceof LedgerAlertError ? undefined : toast(errorText(e), 'err')),
    });
  };
  if (check.isPending)
    return (
      <Screen title="Verifying" subtitle={economy.name} tabBar={false}>
        <SyncSteps
          progress={progress ?? { stage: 'download', downloaded: 0, checked: 0, total: 0 }}
          message="From the first entry, on this phone."
        />
      </Screen>
    );
  if (check.isSuccess && progress?.stage === 'done')
    return (
      <Screen title="Verifying" subtitle={economy.name} tabBar={false} back={() => check.reset()}>
        <SyncSteps
          progress={progress}
          message={`Entry #${economy.head_seq} · state hash matches the server`}
        />
        <ActionButton label="Open the live ledger" onPress={() => router.dismissTo('/ledger')} />
      </Screen>
    );
  if (economy.status === 'alert') return <AlertView economy={economy} onCheckAgain={run} />;
  return <Verified economy={economy} switcher={switcher} onRun={run} />;
}

function Verified({
  economy,
  switcher,
  onRun,
}: {
  economy: EconomyRow;
  switcher?: ReactNode;
  onRun: () => void;
}) {
  const latest = useCheckpoints(economy).data?.find((c) => c.status === 'ratified');
  const toast = useToast((s) => s.show);
  const trusted = economy.trusted_from === 'genesis' ? undefined : economy.trusted_from.split(':')[1];
  const entries = plural(Number(economy.head_seq) + 1, 'entry', 'entries');
  return (
    <Screen header={switcher} right={<IconButton icon="refresh" label="Verify again" onPress={onRun} />}>
      <Card className="items-center gap-3 py-5">
        <View className="size-18 items-center justify-center rounded-full bg-accent-soft">
          <AppIcon name="shield" size={32} color="accent" />
        </View>
        <Text variant="title" align="center">
          Everything checks out
        </Text>
        <Text variant="sub" align="center">
          {trusted
            ? `Trusted the elders' checkpoint at entry ${trusted}, then replayed everything after it, ${ago(economy.verified_at)}`
            : `Replayed ${entries} on this phone, ${ago(economy.verified_at)}`}
        </Text>
      </Card>
      {economy.status === 'unsupported' ? (
        <Notice tone="warn" icon="alert" title="Update the app">
          A newer entry type appeared, and this version won’t guess what it does.
        </Notice>
      ) : null}
      <Card className="gap-3">
        <CheckLine ok>Every entry links to the one before it</CheckLine>
        <CheckLine ok>Every signature and vote verifies</CheckLine>
        <CheckLine ok>Every balance change follows the rules</CheckLine>
        <CheckLine ok>State hash matches the server and the one you accepted</CheckLine>
        <CheckLine ok>This server is the economy’s home</CheckLine>
      </Card>
      <ListCard>
        <Row
          icon="hash"
          title="State hash"
          subtitle={spacedHash(economy.state_hash)}
          mono
          right={<AppIcon name="copy" size={17} color="ink3" />}
          onPress={() =>
            void Clipboard.setStringAsync(economy.state_hash).then(() => toast('State hash copied'))
          }
        />
        <Row
          icon="shield"
          title="Checkpoints"
          subtitle={
            latest
              ? `Latest at entry ${latest.sequence}, ${latest.signers} of ${latest.elders} elders`
              : 'None yet'
          }
          onPress={() => router.push('/ledger/checkpoints')}
        />
        <Row
          icon="dl"
          title="Archives"
          subtitle="History kept on this phone"
          onPress={() => router.push('/ledger/archives')}
        />
      </ListCard>
    </Screen>
  );
}
