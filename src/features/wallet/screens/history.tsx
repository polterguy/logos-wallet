import { FlashList } from '@shopify/flash-list';
import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useCurrentEconomy } from '@/shared/db/hooks';
import { dayGroup } from '@/shared/lib/time';
import { syncEconomy, type HistoryItem, type HistoryKind } from '@/shared/sync';
import {
  ChipPicker,
  EmptyState,
  AppIcon,
  IconButton,
  ListCard,
  Row,
  Screen,
  Sheet,
  SkeletonRows,
  Text,
  useTabSpace,
} from '@/shared/ui';
import { HistoryRow } from '../components/history-row';
import { useHistory } from '../queries/wallet';

type Filter = 'all' | HistoryKind;
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'sent', label: 'Sent' },
  { value: 'received', label: 'Received' },
  { value: 'trade', label: 'Trades' },
  { value: 'mint', label: 'Mints' },
];
type Line =
  { kind: 'title'; text: string } | { kind: 'item'; item: HistoryItem; first: boolean; last: boolean };

function group(items: HistoryItem[]): Line[] {
  const lines: Line[] = [];
  let current = '';
  items.forEach((item, i) => {
    const title = dayGroup(item.time);
    const first = title !== current;
    if (first) lines.push({ kind: 'title', text: (current = title) });
    const next = items[i + 1];
    lines.push({ kind: 'item', item, first, last: !next || dayGroup(next.time) !== title });
  });
  return lines;
}

export function HistoryScreen({ switcher, embedded }: { switcher?: ReactNode; embedded?: boolean }) {
  const economy = useCurrentEconomy();
  const history = useHistory(economy);
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const space = useTabSpace();
  const lines = useMemo(
    () => group((history.data ?? []).filter((h) => filter === 'all' || h.kind === filter)),
    [history.data, filter],
  );
  return (
    <Screen
      title="History"
      subtitle={economy?.name}
      back={!embedded}
      scroll={false}
      width="list"
      right={<IconButton icon="cog" label="Filter" onPress={() => setOpen(true)} />}
    >
      <View className="gap-3 pb-2">
        {switcher}
        <ChipPicker label="Show" options={FILTERS} value={filter} onChange={setFilter} />
      </View>
      {history.isLoading ? (
        <SkeletonRows rows={5} />
      ) : (
        <FlashList
          data={lines}
          keyExtractor={(l) => (l.kind === 'title' ? `t${l.text}` : String(l.item.sequence))}
          getItemType={(l) => l.kind}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: space }}
          refreshing={refreshing}
          onRefresh={() => {
            if (!economy) return;
            setRefreshing(true);
            void syncEconomy(economy.id)
              .catch(() => undefined)
              .finally(() => setRefreshing(false));
          }}
          ListEmptyComponent={
            <EmptyState icon="clock" title={filter === 'all' ? 'Nothing yet' : 'None of these yet'}>
              Every entry that touches your wallet shows up here, checked by your phone.
            </EmptyState>
          }
          renderItem={({ item: l }) =>
            l.kind === 'title' ? (
              <Text variant="overline" accessibilityRole="header" className="pb-2 pt-4">
                {l.text}
              </Text>
            ) : economy ? (
              <View
                className={`border-x border-glass-edge bg-glass-card ${l.first ? 'rounded-t-card border-t' : 'border-t border-t-line'} ${l.last ? 'rounded-b-card border-b' : ''}`}
              >
                <HistoryRow item={l.item} economy={economy} />
              </View>
            ) : null
          }
        />
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="Show">
        <ListCard>
          {FILTERS.map((f) => (
            <Row
              key={f.value}
              title={f.label}
              right={f.value === filter ? <AppIcon name="check" size={18} color="accent" /> : <View />}
              onPress={() => {
                setFilter(f.value);
                setOpen(false);
              }}
            />
          ))}
        </ListCard>
      </Sheet>
    </Screen>
  );
}
