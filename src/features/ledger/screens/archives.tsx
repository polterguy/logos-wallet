import { useState } from 'react';
import { View } from 'react-native';
import { errorText } from '@/shared/api/errors';
import type { ArchiveRow } from '@/shared/db/archives';
import { useArchives, useCurrentEconomy } from '@/shared/db/hooks';
import { shareFile } from '@/shared/lib/share';
import { ago } from '@/shared/lib/time';
import { useToast } from '@/shared/stores/toast';
import { readArchive, verifyArchive } from '@/shared/sync';
import { ActionButton, Card, StatusBadge, EmptyState, Screen, Text } from '@/shared/ui';

const size = (bytes: number) =>
  bytes > 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`;

export function ArchivesScreen() {
  const economy = useCurrentEconomy();
  const archives = useArchives(economy?.id ?? '');
  const toast = useToast((s) => s.show);
  const [busy, setBusy] = useState('');
  if (!economy) return <Screen title="Archives" back />;
  const check = async (a: ArchiveRow) => {
    const file = readArchive(a);
    if (!file) return toast('That file is gone from this phone', 'err');
    setBusy(a.checkpoint);
    try {
      const v = await verifyArchive(file.text, economy);
      toast(`Entries ${v.from} to ${v.to} check out`);
    } catch (e) {
      toast(errorText(e), 'err');
    } finally {
      setBusy('');
    }
  };
  return (
    <Screen title="Archives" subtitle={economy.name} back width="list">
      <Text tone="ink2">
        Old entries you kept before the server deleted them. Each was replayed on this phone before it was
        saved.
      </Text>
      {archives.map((a) => {
        const file = readArchive(a);
        return (
          <Card key={a.checkpoint}>
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <Text variant="heading">{`Entries ${a.from_seq} to ${a.to_seq}`}</Text>
              <StatusBadge icon="shield" label="Verified" />
            </View>
            <Text variant="sub">{`${file ? size(file.size) : 'File missing'} · verified ${ago(a.verified_at)}`}</Text>
            <View className="flex-row flex-wrap gap-2.5">
              <ActionButton
                grow
                size="sm"
                variant="secondary"
                icon="refresh"
                label="Check again"
                loading={busy === a.checkpoint}
                onPress={() => void check(a)}
              />
              <ActionButton
                grow
                size="sm"
                variant="secondary"
                icon="dl"
                label="Save a copy"
                onPress={() =>
                  void shareFile(a.file_uri, 'LOGOS archive').then(
                    (ok) => ok && toast(`Archive of entries ${a.from_seq} to ${a.to_seq} saved`),
                  )
                }
              />
            </View>
          </Card>
        );
      })}
      {archives.length ? null : (
        <EmptyState icon="dl" title="No archives yet">
          Keep one from Checkpoints. Elders keep one automatically before they sign a squash.
        </EmptyState>
      )}
    </Screen>
  );
}
