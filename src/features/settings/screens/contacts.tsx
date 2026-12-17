import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';
import { deleteContact, saveContact, type Contact } from '@/shared/db/contacts';
import { useContacts, useEconomies } from '@/shared/db/hooks';
import { Control, FormInput, FormKey, Input, publicKeySchema } from '@/shared/forms';
import { getPublicKey } from '@/shared/keys';
import { fingerprint } from '@/shared/lib/format';
import { useToast } from '@/shared/stores/toast';
import { verifiedState } from '@/shared/sync';
import {
  NameAvatar,
  ActionButton,
  EmptyState,
  AppIcon,
  IconButton,
  ListCard,
  Row,
  Screen,
  Sheet,
  Text,
} from '@/shared/ui';

const schema = z.object({ name: z.string().trim().min(1, 'Add a name').max(60), key: publicKeySchema });

export function ContactsScreen() {
  const contacts = useContacts();
  const economies = useEconomies().data ?? [];
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Contact | 'new'>();
  const q = query.trim().toLowerCase();
  const shown = contacts.filter(
    (c) =>
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.key.toLowerCase().includes(q) ||
      fingerprint(c.key).replace(/ /g, '').includes(q.replace(/ /g, '')),
  );
  const where = (key: string) =>
    economies
      .filter((e) => verifiedState(e.id)?.wallets.has(key))
      .map((e) => `${e.symbol}${verifiedState(e.id)?.elders.has(key) ? ' elder' : ''}`);
  return (
    <Screen
      title="Contacts"
      back
      width="list"
      tabBar={false}
      right={<IconButton icon="plus" label="Add contact" onPress={() => setEditing('new')} />}
    >
      <Control>
        <AppIcon name="users" size={18} color="ink3" />
        <Input
          value={query}
          onChangeText={setQuery}
          placeholder="Search names or keys"
          accessibilityLabel="Search contacts"
          testID="search-contacts"
        />
      </Control>
      {shown.length ? (
        <ListCard>
          {shown.map((c) => (
            <Row
              key={c.key}
              left={<NameAvatar name={c.name} id={c.key} />}
              title={c.name}
              subtitle={[fingerprint(c.key), ...where(c.key)].join(' · ')}
              onPress={() => setEditing(c)}
            />
          ))}
        </ListCard>
      ) : (
        <EmptyState
          icon="users"
          title={contacts.length ? `No contact matches “${query}”` : 'No contacts yet'}
        >
          {contacts.length ? undefined : 'Give a key a name, and you see the name wherever it shows up.'}
        </EmptyState>
      )}
      <Text variant="small">Names stay on this phone. They never go into a payload or to a server.</Text>
      <ContactSheet
        key={editing === 'new' ? 'new' : editing?.key}
        contact={editing === 'new' ? undefined : editing}
        open={!!editing}
        onClose={() => setEditing(undefined)}
      />
    </Screen>
  );
}

function ContactSheet({ contact, open, onClose }: { contact?: Contact; open: boolean; onClose: () => void }) {
  const toast = useToast((s) => s.show);
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: contact?.name ?? '', key: contact?.key ?? '' },
  });
  const save = form.handleSubmit(
    (v) => {
      saveContact(v.key, v.name);
      onClose();
      form.reset({ name: '', key: '' });
      toast(`${v.name} saved`);
    },
    (e) => toast(e.name ? 'Add a name' : "That isn't a LOGOS public key", 'err'),
  );
  return (
    <Sheet open={open} onClose={onClose} title={contact ? contact.name : 'New contact'}>
      <FormProvider {...form}>
        <FormInput name="name" label="Name" required autoCapitalize="words" placeholder="Lee Okafor" />
        {contact ? (
          <Text variant="mono-sm" selectable>
            {contact.key}
          </Text>
        ) : (
          <FormKey
            name="key"
            label="Public key"
            required
            exclude={getPublicKey()}
            helper="Paste their key or scan the QR code on their Receive screen."
          />
        )}
      </FormProvider>
      <ActionButton label="Save contact" onPress={() => void save()} />
      {contact ? (
        <View className="flex-row flex-wrap gap-2.5">
          <ActionButton
            grow
            variant="secondary"
            icon="send"
            label="Send"
            onPress={() => {
              onClose();
              router.push(`/wallet/send?key=${encodeURIComponent(contact.key)}`);
            }}
          />
          <ActionButton
            grow
            variant="destructive"
            icon="trash"
            label="Delete"
            onPress={() => {
              deleteContact(contact.key);
              onClose();
              toast(`${contact.name} deleted`, 'info');
            }}
          />
        </View>
      ) : null}
    </Sheet>
  );
}
