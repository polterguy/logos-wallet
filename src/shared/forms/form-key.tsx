import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { View } from 'react-native';
import { isPublicKey } from '@/core';
import { useContacts } from '@/shared/db/hooks';
import { fingerprint, shortKey } from '@/shared/lib/format';
import { parseLink } from '@/shared/lib/links';
import { useToast } from '@/shared/stores/toast';
import { ActionButton } from '@/shared/ui/blocks/action-button';
import { ListCard, Row } from '@/shared/ui/blocks/rows';
import { NameAvatar } from '@/shared/ui/blocks/badges';
import { AppIcon } from '@/shared/ui/blocks/app-icon';
import { Pressable } from '@/shared/ui/pressable';
import { QrScanner } from '@/shared/ui/blocks/qr';
import { Sheet } from '@/shared/ui/sheet';
import { Text } from '@/shared/ui/text';
import { Control, FormField, useField, type FieldProps } from './form-field';
import { Input } from '@/shared/ui/input';

/** A public key: paste it, scan it or pick a contact. Keys this form must refuse (your own) go in `exclude`. */
export function FormKey({ name, exclude, ...field }: FieldProps & { exclude?: string }) {
  const f = useField(name);
  const contacts = useContacts();
  const [scanning, setScanning] = useState(false);
  const [picking, setPicking] = useState(false);
  const value = typeof f.value === 'string' ? f.value : '';
  const valid = isPublicKey(value);
  const known = contacts.find((c) => c.key === value);
  const toast = useToast((s) => s.show);

  const take = (text: string) => {
    const link = parseLink(text);
    const key = link?.kind === 'key' || link?.kind === 'pay' ? link.key : undefined;
    if (!key) {
      toast("That isn't a LOGOS public key", 'err');
      return false;
    }
    f.onChange(key);
    return true;
  };

  return (
    <FormField {...field} error={f.error}>
      <Control error={!!f.error} changed={f.changed}>
        {valid ? (
          <Pressable
            className="shrink grow"
            accessibilityLabel={`${known?.name ?? 'Key'}, fingerprint ${fingerprint(value)}. Tap to change`}
            onPress={() => f.onChange('')}
            scaleTo={0.99}
          >
            <View className="flex-row items-center gap-3 py-2">
              <NameAvatar name={known?.name ?? 'K'} id={value} size="sm" />
              <View className="shrink">
                <Text variant="strong">{known?.name ?? shortKey(value)}</Text>
                <Text variant="mono-sm">
                  {known ? `${shortKey(value)} · ${fingerprint(value)}` : fingerprint(value)}
                </Text>
              </View>
            </View>
          </Pressable>
        ) : (
          <Input
            testID={`field-${name}`}
            accessibilityLabel={field.label}
            value={value}
            onChangeText={(t) => f.onChange(t.trim())}
            onBlur={f.onBlur}
            placeholder="Public key"
            autoCapitalize="none"
            className="font-code"
          />
        )}
        <Pressable accessibilityLabel="Scan a QR code" hitSlop={8} onPress={() => setScanning(true)}>
          <View className="size-8 items-center justify-center">
            <AppIcon name="scan" />
          </View>
        </Pressable>
      </Control>
      {valid ? null : (
        <View className="flex-row flex-wrap gap-2">
          <ActionButton
            size="sm"
            variant="secondary"
            icon="copy"
            label="Paste"
            grow
            onPress={() => void Clipboard.getStringAsync().then(take)}
          />
          <ActionButton
            size="sm"
            variant="secondary"
            icon="users"
            label="Contacts"
            grow
            onPress={() => setPicking(true)}
          />
        </View>
      )}
      <QrScanner open={scanning} title="Scan their code" onClose={() => setScanning(false)} onScan={take} />
      <Sheet open={picking} onClose={() => setPicking(false)} title="Pick a contact">
        {contacts.some((c) => c.key !== exclude) ? (
          <ListCard>
            {contacts
              .filter((c) => c.key !== exclude)
              .map((c) => (
                <Row
                  key={c.key}
                  title={c.name}
                  subtitle={fingerprint(c.key)}
                  mono
                  left={<NameAvatar name={c.name} id={c.key} />}
                  onPress={() => {
                    f.onChange(c.key);
                    setPicking(false);
                  }}
                />
              ))}
          </ListCard>
        ) : (
          <Text variant="sub">No contacts yet. Save one from Settings, or from a transfer.</Text>
        )}
      </Sheet>
    </FormField>
  );
}
