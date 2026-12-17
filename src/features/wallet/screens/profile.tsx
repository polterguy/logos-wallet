import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { getPublicKey } from '@/shared/keys';
import { Control, Input } from '@/shared/forms';
import { usePreferences } from '@/shared/stores/preferences';
import { useToast } from '@/shared/stores/toast';
import {
  ActionButton,
  Card,
  Glass,
  Grow,
  AppIcon,
  IconButton,
  ListCard,
  Progress,
  Ring,
  Row,
  Screen,
  SectionTitle,
  Sheet,
  Text,
} from '@/shared/ui';
import { useProfile, type Profile } from '../hooks/use-profile';

const next = (p: Profile): { title: string; subtitle: string; to: string } | undefined => {
  const has = (id: string) => p.badges.find((b) => b.id === id)?.earned;
  if (!has('backed-up'))
    return { title: 'Next: back up your key', subtitle: '+50 XP · takes a minute', to: '/backup' };
  if (!p.economies)
    return { title: 'Next: join an economy', subtitle: '+20 XP for each one', to: '/economies/add' };
  if (!has('verifier-7'))
    return {
      title: `Next: verify a ledger ${7 - Math.min(6, p.streak)} more days in a row`,
      subtitle: '+50 XP · opening the app counts',
      to: '/ledger/verify',
    };
  if (!has('voter'))
    return { title: 'Next: cast your first vote', subtitle: '+30 XP · elders only', to: '/govern' };
  if (!has('first-trade'))
    return { title: 'Next: complete a trade', subtitle: '+40 XP', to: '/exchange/trades' };
  if (!has('verifier-30'))
    return {
      title: `Next: verify a ledger ${30 - Math.min(29, p.streak)} more days in a row`,
      subtitle: '+100 XP',
      to: '/ledger/verify',
    };
  return undefined;
};

export function ProfileScreen() {
  const p = useProfile();
  const { name, update } = usePreferences();
  const toast = useToast((s) => s.show);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const step = next(p);
  const earned = p.badges.filter((b) => b.earned).length;
  const key = getPublicKey();
  return (
    <Screen
      title="Profile"
      subtitle={name || undefined}
      back
      tabBar={false}
      right={
        <>
          <IconButton icon="pen" label="Change your name" onPress={() => setEditing(true)} />
          <IconButton
            icon="link"
            label="Copy your public key"
            onPress={() => key && void Clipboard.setStringAsync(key).then(() => toast('Public key copied'))}
          />
        </>
      }
    >
      <Card className="flex-row flex-wrap items-center gap-4">
        <Ring value={p.level.progress} size={76} label={`Level ${p.level.level}`}>
          <Text variant="title">{p.level.level}</Text>
        </Ring>
        <View className="shrink grow basis-40 gap-2">
          <View>
            <Text variant="heading">{p.level.name}</Text>
            <Text variant="small">
              {p.level.nextAt
                ? `${p.xp} / ${p.level.nextAt} XP to Level ${p.level.level + 1} · ${p.level.next}`
                : `${p.xp} XP · the highest level`}
            </Text>
          </View>
          <Progress value={p.level.progress * 100} accessibilityLabel="Progress to the next level" />
        </View>
      </Card>
      <View className="flex-row flex-wrap gap-2">
        {(
          [
            ['Trades', p.trades],
            ['Votes', p.votes],
            ['Day streak', p.streak],
            ['Economies', p.economies],
          ] as const
        ).map(([label, n]) => (
          <Grow key={label} base={78}>
            <Glass className="grow items-center px-1 py-2.5">
              <Text variant="heading">{n}</Text>
              <Text variant="small" align="center">
                {label}
              </Text>
            </Glass>
          </Grow>
        ))}
      </View>
      {step ? (
        <ListCard>
          <Row
            icon="forward"
            iconColor="warn"
            title={step.title}
            subtitle={step.subtitle}
            onPress={() => router.push(step.to as '/wallet')}
          />
        </ListCard>
      ) : null}
      <SectionTitle title="Badges" right={<Text variant="sub">{`${earned} of ${p.badges.length}`}</Text>} />
      <View className="flex-row flex-wrap gap-2.5">
        {p.badges.map((b) => (
          <Grow key={b.id} base={102}>
            <Glass
              className="grow items-center gap-2 px-1 py-3"
              accessible
              accessibilityLabel={`${b.name}, ${b.earned ? 'earned' : 'not earned yet'}`}
            >
              <View
                className={`size-11 items-center justify-center rounded-full ${b.earned ? 'bg-accent-soft' : 'bg-muted'}`}
              >
                <AppIcon name={b.earned ? b.icon : 'lock'} size={20} color={b.earned ? 'accent' : 'ink3'} />
              </View>
              <Text variant="chip" align="center">
                {b.name}
              </Text>
            </Glass>
          </Grow>
        ))}
      </View>
      <Text variant="small">
        Badges reward taking part: backing up, voting, verifying. Never how much you trade.
      </Text>
      <Sheet open={editing} onClose={() => setEditing(false)} title="Your name">
        <Text variant="sub">Shown on this phone and beside your QR code. It never goes into a ledger.</Text>
        <Control>
          <Input
            value={draft}
            onChangeText={setDraft}
            placeholder="Name"
            autoCapitalize="words"
            maxLength={40}
            accessibilityLabel="Your name"
          />
        </Control>
        <ActionButton
          label="Save"
          onPress={() => {
            update({ name: draft.trim() });
            setEditing(false);
            toast('Name saved');
          }}
        />
      </Sheet>
    </Screen>
  );
}
