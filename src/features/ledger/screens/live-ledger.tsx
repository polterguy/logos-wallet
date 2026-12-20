import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import { useOnline } from '@/shared/api/online';
import type { EconomyRow, EntryRow } from '@/shared/db/economies';
import { useCurrentEconomy, useEntries, useNames, useProgressRows } from '@/shared/db/hooks';
import { hostOf } from '@/shared/lib/format';
import { streak } from '@/shared/lib/streak';
import { ageShort, now } from '@/shared/lib/time';
import { isUnreachable } from '@/shared/sync';
import {
  ActionButton,
  Card,
  ConnectionBanner,
  EmptyState,
  AppIcon,
  LinkButton,
  LiveDot,
  Notice,
  Pressable,
  Ring,
  Screen,
  SectionTitle,
  Text,
  useTabSpace,
} from '@/shared/ui';
import { BarChart } from '@/shared/ui/blocks/charts';
import { useLiveLedger } from '../queries/ledger';
import { describe, lastHour, spacedHash } from '../lib/words';

const TILE = {
  accent: 'bg-accent-soft',
  info: 'bg-info-soft',
  warn: 'bg-warn-soft',
  up: 'bg-up-soft',
} as const;

export function EntryLine({
  entry,
  economy,
  fresh,
  name,
}: {
  entry: EntryRow;
  economy: EconomyRow;
  fresh?: boolean;
  name: (k: string) => string;
}) {
  const d = describe(entry, economy, name);
  return (
    <Pressable
      scaleTo={0.99}
      accessibilityLabel={`${d.title}, entry ${entry.sequence}, ${d.detail}, verified`}
      onPress={() => router.push(`/ledger/entry/${entry.sequence}?economy=${economy.id}`)}
      testID={`entry-${entry.sequence}`}
    >
      <View
        className={`min-h-row flex-row items-center gap-3 px-3.5 py-2.5 ${fresh ? 'bg-accent-soft' : ''}`}
      >
        <View className={`size-9 items-center justify-center rounded-control ${TILE[d.tone]}`}>
          <AppIcon name={d.icon} size={17} color={d.tone} />
        </View>
        <View className="shrink grow basis-24">
          <View className="flex-row flex-wrap items-baseline gap-x-2">
            <Text variant="strong">{d.title}</Text>
            <Text variant="mono-sm">{`#${entry.sequence}`}</Text>
          </View>
          <Text variant="sub">{d.detail}</Text>
        </View>
        <View className="items-end gap-0.5">
          <Text variant="small">{entry.seen_at ? ageShort(entry.seen_at) : ''}</Text>
          <AppIcon name="check" size={14} color="up" strokeWidth={2.25} />
        </View>
      </View>
    </Pressable>
  );
}

export function LiveLedgerScreen({
  switcher,
  embedded,
}: {
  switcher?: ReactNode;
  /** A column on a tablet. */ embedded?: boolean;
}) {
  const economy = useCurrentEconomy();
  const entries = useEntries(economy?.id).data;
  const live = useLiveLedger(economy);
  const names = useNames();
  const online = useOnline((s) => s.online);
  const days = streak(useProgressRows());
  const space = useTabSpace();
  const newest = useMemo(() => [...(entries ?? [])].reverse(), [entries]);
  const at = now();
  const hour = useMemo(() => lastHour(entries ?? [], at), [entries, at]);
  const unreachable = !!live.error && isUnreachable(live.error);
  if (!economy)
    return (
      <Screen title="Ledger">
        <EmptyState
          icon="book"
          title="Join an economy first"
          action={
            <ActionButton label="Add an economy" icon="plus" onPress={() => router.push('/economies/add')} />
          }
        >
          Your phone checks every entry of its ledger, and shows them here as they land.
        </EmptyState>
      </Screen>
    );
  const on = online && !unreachable && economy.status === 'ok';
  const total = hour.reduce((a, b) => a + b, 0);
  return (
    <Screen
      header={embedded ? undefined : switcher}
      title={embedded ? 'Live ledger' : undefined}
      scroll={false}
      width="list"
      right={
        <View className="flex-row items-center gap-2" accessibilityLiveRegion="polite">
          {on ? <LiveDot /> : null}
          <Text variant="label" tone={on ? 'up' : 'ink3'}>
            {on ? 'Live' : 'Paused'}
          </Text>
        </View>
      }
    >
      <FlashList
        data={newest}
        keyExtractor={(e) => String(e.sequence)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: space }}
        ListHeaderComponent={
          <View className="gap-3 pb-3">
            <ConnectionBanner
              verifiedAt={economy.verified_at}
              unreachable={unreachable ? hostOf(economy.home) : undefined}
              onRetry={() => void live.refetch()}
            />
            {economy.status === 'alert' ? (
              <Notice
                tone="danger"
                icon="alert"
                title="This ledger failed a check"
                action={<LinkButton label="See what differs" onPress={() => router.push('/ledger/verify')} />}
              >
                The app stopped following it. What you see is what you accepted before.
              </Notice>
            ) : null}
            <Pressable
              scaleTo={0.99}
              accessibilityLabel={`Verified to entry ${economy.head_seq}. Open the full check`}
              onPress={() => router.push('/ledger/verify')}
            >
              <Card className="flex-row items-center gap-3">
                <Ring
                  value={1}
                  size={46}
                  stroke={4}
                  color={economy.status === 'alert' ? 'danger' : 'up'}
                  label="Verified"
                >
                  <AppIcon name="shield" size={18} color={economy.status === 'alert' ? 'danger' : 'up'} />
                </Ring>
                <View className="shrink grow">
                  <Text variant="strong">{`Verified to entry #${economy.head_seq}`}</Text>
                  <Text variant="mono-sm">{`state ${spacedHash(economy.state_hash)}`}</Text>
                </View>
                <View className="items-end">
                  <Text variant="title" tone="accent">
                    {days}
                  </Text>
                  <Text variant="small">day streak</Text>
                </View>
              </Card>
            </Pressable>
            <Card className="gap-2">
              <View className="flex-row justify-between">
                <Text variant="label">Entries, last hour</Text>
                <Text variant="mono">{total}</Text>
              </View>
              <BarChart values={hour} tone="up" label={`${total} entries in the last hour`} />
            </Card>
            <SectionTitle
              title="Newest first"
              right={<LinkButton label="Full check" onPress={() => router.push('/ledger/verify')} />}
            />
          </View>
        }
        renderItem={({ item, index }) => (
          <View
            className={`border-x border-glass-edge bg-glass-card ${index === 0 ? 'overflow-hidden rounded-t-card border-t' : 'border-t border-t-line'} ${index === newest.length - 1 ? 'rounded-b-card border-b' : ''}`}
          >
            <EntryLine
              entry={item}
              economy={economy}
              name={names.of}
              fresh={!!item.seen_at && at - item.seen_at < 60}
            />
          </View>
        )}
      />
    </Screen>
  );
}
