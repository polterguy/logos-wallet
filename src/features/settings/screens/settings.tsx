import { router } from 'expo-router';
import { useState } from 'react';
import { useEconomies, useProgressRows } from '@/shared/db/hooks';
import { getSetting, setSetting } from '@/shared/db/settings';
import { backupState } from '@/shared/keys';
import { hostOf, plural } from '@/shared/lib/format';
import { levelOf } from '@/shared/lib/progress';
import { shortDay } from '@/shared/lib/time';
import { usePreferences } from '@/shared/stores/preferences';
import { useSession } from '@/shared/stores/session';
import { useToast } from '@/shared/stores/toast';
import {
  NameAvatar,
  ActionButton,
  Glass,
  AppIcon,
  ListCard,
  Row,
  Screen,
  Sheet,
  SwitchRow,
  Text,
} from '@/shared/ui';

const NOTIFY = [
  { key: 'votes', title: 'Votes waiting for you', subtitle: 'When a proposal needs your yes or no' },
  { key: 'claims', title: 'Trades to claim', subtitle: 'Before a lock you can claim expires' },
  { key: 'warnings', title: 'Ledger warnings', subtitle: 'If a server shows a different history' },
] as const;

export function SettingsScreen() {
  const { name, theme, valueIn, update } = usePreferences();
  const economies = useEconomies().data ?? [];
  const level = levelOf(useProgressRows().reduce((n, r) => n + r.xp, 0));
  const operator = useSession((s) => s.operator);
  const toast = useToast((s) => s.show);
  const [sheet, setSheet] = useState<'notify' | 'value'>();
  const backup = backupState();
  const home = economies.find((e) => e.id === valueIn) ?? economies[0];
  const who = name || 'My wallet';
  return (
    <Screen title="Settings">
      <ListCard>
        <Row
          left={<NameAvatar name={who} tone="accent" />}
          title={who}
          subtitle={`Level ${level.level} · ${level.name} · ${plural(economies.length, 'economy', 'economies')} · ${backup.savedAt ? `backup saved ${shortDay(backup.savedAt)}` : 'no backup yet'}`}
          onPress={() => router.push('/wallet/profile')}
        />
      </ListCard>
      <ListCard>
        <Row
          icon="key"
          iconColor="accent"
          title="Keys and backup"
          subtitle={
            !backup.savedAt
              ? 'No backup yet'
              : backup.stale
                ? 'Something was added since your last backup'
                : 'Your key, delegate keys, encrypted backup'
          }
          onPress={() => router.push('/settings/keys')}
        />
        <Row
          icon="users"
          iconColor="accent"
          title="Contacts"
          subtitle="Names for keys, kept on this phone"
          onPress={() => router.push('/settings/contacts')}
        />
        <Row
          icon="finger"
          iconColor="accent"
          title="Security"
          subtitle="On open and before signing"
          onPress={() => router.push('/settings/security')}
        />
        <Row
          icon="sun"
          iconColor="accent"
          title="Appearance"
          subtitle={{ dark: 'Dark', light: 'Light', system: 'Follows your phone' }[theme]}
          onPress={() => router.push('/settings/appearance')}
        />
        {economies.length ? (
          <Row
            icon="wallet"
            iconColor="accent"
            title="Show values in"
            subtitle={home ? `${home.symbol} · ${home.name}` : undefined}
            onPress={() => setSheet('value')}
          />
        ) : null}
        <Row
          icon="bell"
          iconColor="accent"
          title="Notifications"
          subtitle="What the bell on Home shows"
          onPress={() => setSheet('notify')}
        />
      </ListCard>
      <ListCard>
        {operator ? (
          <Row
            icon="server"
            title="Operator"
            subtitle={`${hostOf(operator.server)} · signed in as ${operator.username}`}
            onPress={() => router.push('/operator')}
          />
        ) : null}
        <Row
          icon="info"
          title="About"
          subtitle="Version, protocol and licence"
          onPress={() => router.push('/settings/about')}
        />
      </ListCard>
      <Sheet open={sheet === 'notify'} onClose={() => setSheet(undefined)} title="Notifications">
        <Glass>
          {NOTIFY.map((n) => (
            <NotifyRow key={n.key} id={`notify:${n.key}`} title={n.title} subtitle={n.subtitle} />
          ))}
        </Glass>
        <Text variant="small">
          These show inside the app. LOGOS servers don’t send messages to phones, so nothing arrives while the
          app is closed.
        </Text>
        <ActionButton
          label="Done"
          onPress={() => {
            setSheet(undefined);
            toast('Notification settings saved');
          }}
        />
      </Sheet>
      <Sheet open={sheet === 'value'} onClose={() => setSheet(undefined)} title="Show values in">
        <ListCard>
          {economies.map((e) => (
            <Row
              key={e.id}
              left={<NameAvatar name={e.name} id={e.id} />}
              title={e.symbol}
              subtitle={e.name}
              right={e.id === home?.id ? <AppIcon name="check" size={18} color="accent" /> : undefined}
              onPress={() => {
                update({ valueIn: e.id });
                setSheet(undefined);
                toast(`Values show in ${e.symbol}`);
              }}
            />
          ))}
        </ListCard>
        <Text variant="small">Converted at the median rate of completed trades. Never in state money.</Text>
      </Sheet>
    </Screen>
  );
}

function NotifyRow({ id, title, subtitle }: { id: string; title: string; subtitle: string }) {
  const [on, setOn] = useState(() => getSetting(id) !== 'off');
  return (
    <SwitchRow
      title={title}
      subtitle={subtitle}
      value={on}
      onChange={(v) => {
        setSetting(id, v ? 'on' : 'off');
        setOn(v);
      }}
    />
  );
}
