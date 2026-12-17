import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { saveContact } from '@/shared/db/contacts';
import { getEconomy, getEntryByOperation } from '@/shared/db/economies';
import { useNames } from '@/shared/db/hooks';
import { Input, Control } from '@/shared/forms';
import { shortHash, signed } from '@/shared/lib/format';
import { dateTime } from '@/shared/lib/time';
import { useToast } from '@/shared/stores/toast';
import { walletHistory } from '@/shared/sync';
import {
  NameAvatar,
  BigAmount,
  ActionButton,
  StatusBadge,
  EmptyState,
  IconButton,
  ListCard,
  Row,
  Screen,
  Sheet,
  Text,
} from '@/shared/ui';

export function TransferDetailScreen({ economyId, operation }: { economyId: string; operation: string }) {
  const names = useNames();
  const toast = useToast((s) => s.show);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const [saved, setSaved] = useState(false);
  const economy = getEconomy(economyId);
  const entry = getEntryByOperation(economyId, operation);
  const item = entry && walletHistory([entry], names.me ?? '')[0];
  if (!economy || !entry || !item)
    return (
      <Screen title="Transfer" back>
        <EmptyState icon="book" title="That entry isn’t on this phone" />
      </Screen>
    );
  const p = JSON.parse(entry.payload) as Record<string, string>;
  const signer = p.sender ?? p.proposer ?? p.founder ?? p.key;
  const other = item.other;
  const who = other ? names.of(other) : economy.name;
  const direction =
    item.kind === 'sent'
      ? `To ${who}`
      : item.kind === 'received'
        ? `From ${who}`
        : item.kind === 'mint'
          ? entry.type === 'genesis'
            ? 'The first supply'
            : 'Minted by the elders'
          : who;
  const copy = (text: string) => void Clipboard.setStringAsync(text).then(() => toast('Copied', 'ok'));
  const transfer = entry.type === 'transfer';
  return (
    <Screen title="Transfer" back tabBar={false}>
      <View className="items-center gap-2 py-3">
        <NameAvatar size="lg" name={who} id={other} icon={transfer ? undefined : 'mint'} />
        <BigAmount value={signed(item.change, economy.precision)} symbol={economy.symbol} />
        <Text variant="sub" align="center">
          {[direction, item.time ? dateTime(item.time) : ''].filter(Boolean).join(' · ')}
        </Text>
        <View className="items-center">
          <StatusBadge icon="shield" label="In the ledger and verified" />
        </View>
      </View>
      <ListCard>
        <Row
          title="Ledger entry"
          subtitle={`#${entry.sequence}`}
          onPress={() => router.push(`/ledger/entry/${entry.sequence}?economy=${economyId}`)}
        />
        <Row
          title="Operation id"
          subtitle={shortHash(entry.operation)}
          mono
          right={
            <IconButton icon="copy" label="Copy the operation id" onPress={() => copy(entry.operation)} />
          }
        />
        <Row
          title="Entry hash"
          subtitle={
            entry.sequence
              ? `${shortHash(entry.hash)}, links to #${entry.sequence - 1}`
              : shortHash(entry.hash)
          }
          mono
          right={<IconButton icon="copy" label="Copy the entry hash" onPress={() => copy(entry.hash)} />}
        />
        <Row
          title="Signed by"
          subtitle={
            entry.type === 'mint'
              ? 'Most of the elders · votes checked on this phone'
              : `${names.of(signer)} · ES256 · signature checked on this phone`
          }
        />
        {p.nonce && transfer ? <Row title="Nonce" subtitle={p.nonce} /> : null}
      </ListCard>
      {other && transfer ? (
        saved ? (
          <ActionButton
            label="Open contacts"
            variant="secondary"
            onPress={() => router.push('/settings/contacts')}
          />
        ) : names.has(other) ? null : (
          <ActionButton
            label="Save as a contact"
            icon="user"
            variant="secondary"
            onPress={() => setNaming(true)}
          />
        )
      ) : null}
      <Sheet open={naming} onClose={() => setNaming(false)} title="Save as a contact">
        <Text variant="sub">The name stays on this phone.</Text>
        <Control>
          <Input
            value={name}
            onChangeText={setName}
            placeholder="Name"
            autoCapitalize="words"
            accessibilityLabel="Name"
            testID="contact-name"
          />
        </Control>
        <ActionButton
          label="Save contact"
          onPress={() => {
            if (!name.trim() || !other) return toast('Add a name', 'err');
            saveContact(other, name);
            setSaved(true);
            setNaming(false);
            toast(`${name.trim()} saved to contacts`);
          }}
        />
      </Sheet>
    </Screen>
  );
}
