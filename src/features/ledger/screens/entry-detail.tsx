import * as Clipboard from 'expo-clipboard';
import { View } from 'react-native';
import { getEconomy } from '@/shared/db/economies';
import { useEntry, useNames } from '@/shared/db/hooks';
import { fingerprint, plural, shortHash } from '@/shared/lib/format';
import { dateTime } from '@/shared/lib/time';
import { useToast } from '@/shared/stores/toast';
import {
  NameAvatar,
  Card,
  StatusBadge,
  EmptyState,
  IconButton,
  ListCard,
  Row,
  Screen,
  Text,
} from '@/shared/ui';
import { describe } from '../lib/words';

export function EntryDetailScreen({ economyId, sequence }: { economyId: string; sequence: number }) {
  const economy = getEconomy(economyId);
  const entry = useEntry(economyId, sequence).data;
  const names = useNames();
  const toast = useToast((s) => s.show);
  if (!economy || !entry)
    return (
      <Screen title={`Entry #${sequence}`} back>
        <EmptyState icon="book" title="That entry isn’t on this phone">
          It may have been squashed before you joined.
        </EmptyState>
      </Screen>
    );
  const d = describe(entry, economy, names.of);
  const signers = JSON.parse(entry.signatures) as { key: string }[];
  const copy = (v: string) => () => void Clipboard.setStringAsync(v).then(() => toast('Copied'));
  const hash = (title: string, v: string, note = '') => (
    <Row
      title={title}
      subtitle={`${shortHash(v)}${note}`}
      mono
      right={<IconButton icon="copy" label={`Copy the ${title.toLowerCase()}`} onPress={copy(v)} />}
    />
  );
  return (
    <Screen title={`Entry #${sequence}`} subtitle={economy.name} back tabBar={false}>
      <View className="items-center gap-2 py-3">
        <NameAvatar size="lg" icon={d.icon} tone={d.tone} />
        <Text variant="title" align="center">
          {d.title}
        </Text>
        <Text variant="sub" align="center">
          {d.detail}
        </Text>
        <StatusBadge icon="shield" label="Checked on this phone" />
      </View>
      <ListCard>
        {hash('Operation id', entry.operation)}
        {hash('Entry hash', entry.hash)}
        {sequence ? hash('Previous hash', entry.previous, `, entry #${sequence - 1}`) : null}
        <Row
          title="Seen"
          subtitle={
            entry.seen_at ? dateTime(entry.seen_at) : 'Before you joined. Entries carry no time of their own.'
          }
        />
      </ListCard>
      <Text variant="overline">
        {signers.length
          ? signers.length > 1 || ['mint', 'elder.add', 'elder.remove', 'server.migrate'].includes(entry.type)
            ? `${plural(signers.length, 'yes vote')}, all checked`
            : 'Signed by'
          : 'No signature needed'}
      </Text>
      {signers.length ? (
        <ListCard>
          {signers.map((s) => (
            <Row
              key={s.key}
              left={<NameAvatar name={names.of(s.key)} id={s.key} />}
              title={names.of(s.key)}
              subtitle={fingerprint(s.key)}
              mono
            />
          ))}
        </ListCard>
      ) : (
        <Text variant="sub">
          Anyone may claim or refund a lock. The money can only go to the wallet the lock names.
        </Text>
      )}
      <Text variant="overline">Payload</Text>
      <Card>
        <Text variant="mono-sm" selectable>
          {entry.payload}
        </Text>
      </Card>
    </Screen>
  );
}
