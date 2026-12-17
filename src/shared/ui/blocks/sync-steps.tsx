import { View } from 'react-native';
import { plural } from '@/shared/lib/format';
import type { SyncProgress, SyncStage } from '@/shared/sync';
import { Card } from '@/shared/ui/card';
import { AppIcon, type IconName } from './app-icon';
import { Progress } from '@/shared/ui/progress';
import { Ring } from './ring';
import { Text } from '@/shared/ui/text';

const ORDER: SyncStage[] = ['download', 'signatures', 'replay', 'compare', 'done'];

/** SyncProgress: download, signatures, replay, compare. The first sync and every re-check use it. */
export function SyncSteps({
  progress,
  title,
  message,
}: {
  progress: SyncProgress;
  title?: string;
  message?: string;
}) {
  const at = ORDER.indexOf(progress.stage);
  const part = progress.total ? progress.checked / progress.total : 0;
  const value =
    progress.stage === 'done'
      ? 1
      : progress.stage === 'compare'
        ? 0.95
        : progress.stage === 'replay'
          ? 0.9
          : progress.stage === 'signatures'
            ? 0.1 + part * 0.75
            : 0.05;
  const steps: { icon: IconName; title: string; detail: string; stage: SyncStage }[] = [
    {
      icon: 'dl',
      title: 'Download new entries',
      detail: progress.downloaded ? plural(progress.downloaded, 'entry', 'entries') : 'Nothing new so far',
      stage: 'download',
    },
    {
      icon: 'pen',
      title: 'Check every signature',
      detail: progress.total ? `${progress.checked} of ${progress.total} checked` : 'Signatures and votes',
      stage: 'signatures',
    },
    {
      icon: 'hash',
      title: 'Replay and hash the state',
      detail: 'Balances, nonces and locks',
      stage: 'replay',
    },
    {
      icon: 'server',
      title: 'Compare with the home server',
      detail: 'State hash and ledger head',
      stage: 'compare',
    },
  ];
  return (
    <View className="gap-4">
      <View className="items-center gap-3 py-3" accessibilityLiveRegion="polite">
        <Ring value={value} size={96} color="up" label={`${Math.round(value * 100)}% checked`}>
          <AppIcon name="shield" size={34} color="up" />
        </Ring>
        <Text variant="title" align="center">
          {title ?? (progress.stage === 'done' ? 'Everything checks out' : 'Checking the ledger')}
        </Text>
        {message ? (
          <Text variant="sub" align="center">
            {message}
          </Text>
        ) : null}
      </View>
      <Progress value={value * 100} accessibilityLabel="Verification" />
      <Card className="gap-3.5">
        {steps.map((s) => {
          const done = ORDER.indexOf(s.stage) < at;
          return (
            <View key={s.title} className="flex-row items-center gap-3">
              <View className="size-8 items-center justify-center rounded-full bg-accent-soft">
                <AppIcon name={s.icon} size={16} color="accent" />
              </View>
              <View className="shrink grow">
                <Text variant="strong">{s.title}</Text>
                <Text variant="small">{s.detail}</Text>
              </View>
              {done ? <AppIcon name="check" size={18} color="up" /> : null}
            </View>
          );
        })}
      </Card>
    </View>
  );
}
