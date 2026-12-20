import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { errorText } from '@/shared/api/errors';
import { useOnline } from '@/shared/api/online';
import type { EconomyRow } from '@/shared/db/economies';
import { useArchives, useCurrentEconomy } from '@/shared/db/hooks';
import { shortHash } from '@/shared/lib/format';
import { withXp } from '@/shared/lib/progress';
import { useToast } from '@/shared/stores/toast';
import { readArchive, useMyWallet } from '@/shared/sync';
import {
  ActionButton,
  Card,
  CheckLine,
  StatusBadge,
  EmptyState,
  AppIcon,
  IconButton,
  Notice,
  Screen,
  SkeletonRows,
  Text,
} from '@/shared/ui';
import { autoSign, useDelegate, useKeepArchive, useSign, useToSign, type ToSign } from '../queries/elder';

export function ToSignScreen() {
  const economy = useCurrentEconomy();
  const mine = useMyWallet(economy?.id);
  const list = useToSign(economy);
  const online = useOnline((s) => s.online);
  const delegate = useDelegate(economy).data;
  if (!economy || !mine.elder)
    return (
      <Screen title="To sign" back>
        <EmptyState icon="pen" title="For elders">
          Only elders sign checkpoints. You aren’t one in this economy.
        </EmptyState>
      </Screen>
    );
  const auto = autoSign(economy.id) && !!delegate?.here;
  return (
    <Screen
      title="To sign"
      subtitle={`Elder tools · ${economy.name}`}
      back
      right={<IconButton icon="key" label="Delegate key" onPress={() => router.push('/elder/delegate')} />}
      onRefresh={() => list.refetch()}
    >
      {list.isLoading ? (
        <Card>
          <SkeletonRows rows={2} />
        </Card>
      ) : list.isError ? (
        <Notice tone="warn" icon="alert" title="Couldn’t load what’s waiting">
          {errorText(list.error)}
        </Notice>
      ) : list.data?.length ? (
        list.data.map((item) => (
          <ItemCard
            key={item.id + item.kind}
            item={item}
            economy={economy}
            auto={auto}
            canDelegate={!!delegate?.here}
          />
        ))
      ) : (
        <EmptyState icon="check" title={online ? 'Nothing to sign' : 'Signing needs a connection'}>
          {online ? 'The server’s operator proposes checkpoints. They show up here.' : undefined}
        </EmptyState>
      )}
      {auto ? (
        <Notice tone="accent" icon="key">
          Auto-signing with your delegate key is on. Checkpoints this phone computes itself are signed for you
          when you open this screen.
        </Notice>
      ) : null}
    </Screen>
  );
}

function ItemCard({
  item,
  economy,
  auto,
  canDelegate,
}: {
  item: ToSign;
  economy: EconomyRow;
  auto: boolean;
  canDelegate: boolean;
}) {
  const sign = useSign(economy);
  const toast = useToast((s) => s.show);
  const keep = useKeepArchive(economy);
  const archive = useArchives(economy.id).find((a) => a.checkpoint === item.id);
  const file = archive && readArchive(archive);
  const squash = item.kind === 'squash';
  const ready = !item.problems.length && !item.mine && (!squash || !!file);

  const run = (delegate: boolean) =>
    sign.mutate(
      { item, delegate },
      {
        onSuccess: (r) =>
          toast(
            withXp(
              squash
                ? `Squash signed · ${item.signers + 1} of ${item.required}`
                : `Checkpoint signed${r.done ? ' · ratified' : ''}`,
              r.xp,
            ),
          ),
        onError: (e) => toast(errorText(e), 'err'),
      },
    );
  // Auto-sign: once per item, checkpoints only. A squash deletes history, so a person always decides.
  const tried = useRef(false);
  useEffect(() => {
    if (!auto || squash || !ready || tried.current) return;
    tried.current = true;
    run(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, ready]);

  return (
    <Card testID={`to-sign-${item.kind}`}>
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <StatusBadge
          tone={squash ? 'warn' : 'info'}
          icon={squash ? 'trash' : 'shield'}
          label={squash ? 'Squash' : 'Checkpoint'}
        />
        <Text variant="small">{`${item.signers} of ${item.required} signatures`}</Text>
      </View>
      <Text variant="heading" className="text-button">
        {squash ? `Delete entries up to ${item.sequence} from the server` : `State at entry ${item.sequence}`}
      </Text>
      {squash ? (
        <Text variant="sub">
          Covered by a ratified checkpoint. Balances don’t change. Keep the archive first, so the history
          stays with you.
        </Text>
      ) : null}
      {item.problems.length ? (
        item.problems.map((p) => (
          <CheckLine key={p} ok={false}>
            {p}
          </CheckLine>
        ))
      ) : (
        <>
          <CheckLine ok>Your phone computed the same state hash</CheckLine>
          <CheckLine ok>
            {item.previousSequence
              ? `Extends the checkpoint at entry ${item.previousSequence}, which you accepted`
              : 'The first checkpoint of this economy'}
          </CheckLine>
        </>
      )}
      <Text variant="mono-sm">{`state ${shortHash(item.fields.state_hash)} · ledger ${shortHash(item.fields.ledger_hash)}`}</Text>
      {squash && archive && file ? (
        <View className="flex-row items-center gap-2">
          <AppIcon name="dl" size={16} color="accent" />
          <Text
            variant="sub"
            className="text-ink"
          >{`Archive saved and verified · ${Math.max(1, Math.round(file.size / 1000))} KB`}</Text>
        </View>
      ) : null}
      {item.mine ? (
        <View className="flex-row items-center gap-2">
          <AppIcon name="check" size={16} color="up" />
          <Text variant="sub" tone="up" className="shrink">
            {item.signers >= item.required
              ? 'Signed · ratified'
              : `Signed · waiting for ${item.required - item.signers} more`}
          </Text>
        </View>
      ) : item.problems.length ? null : squash && !file ? (
        <ActionButton
          size="sm"
          variant="secondary"
          icon="dl"
          label="Download and check the archive"
          loading={keep.isPending}
          onPress={() =>
            keep.mutate(item.id, {
              onSuccess: (a) => toast(`Entries ${a.from_seq} to ${a.to_seq} verified and kept`),
              onError: (e) => toast(errorText(e), 'err'),
            })
          }
        />
      ) : (
        <ActionButton
          size="sm"
          variant={squash ? 'secondary' : 'default'}
          icon="finger"
          label={squash ? 'Sign squash' : 'Sign checkpoint'}
          loading={sign.isPending}
          onPress={() => run(canDelegate)}
        />
      )}
    </Card>
  );
}
