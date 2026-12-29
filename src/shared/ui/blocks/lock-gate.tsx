import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, View } from 'react-native';
import { biometricName, hasMainKey, unlock } from '@/shared/keys';
import { useSession } from '@/shared/stores/session';
import { ActionButton } from './action-button';
import { AppIcon } from './app-icon';
import { Logo } from './logo';
import { Text } from '@/shared/ui/text';

const AWAY_MS = 5 * 60_000;

/** The app lock: Splash until the phone says it's you, at launch and after five minutes away. */
export function LockGate({ children }: { children: ReactNode }) {
  const { unlocked, setUnlocked } = useSession();
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState('Face ID');
  const [opened, setOpened] = useState(() => !hasMainKey());
  const left = useRef<number | null>(null);

  const ask = useCallback(() => {
    unlock()
      .then((ok) => {
        setUnlocked(ok);
        setFailed(!ok);
        if (ok) setOpened(true);
      })
      .catch(() => setFailed(true));
  }, [setUnlocked]);

  useEffect(() => {
    void biometricName().then(setName);
    // Nothing to protect before there is a key. With one, a new window starts locked: Android can close the window on
    // Back and keep the app running, so an earlier unlock may still be in the session.
    setUnlocked(!hasMainKey());
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') left.current = Date.now();
      else if (s === 'active' && left.current) {
        const away = Date.now() - left.current;
        left.current = null;
        if (away >= AWAY_MS && hasMainKey()) {
          setFailed(false);
          setUnlocked(false);
        }
      }
    });
    return () => sub.remove();
  }, [setUnlocked]);

  // Locked at launch, after time away, or from Settings: ask once. After a refusal the button asks again.
  useEffect(() => {
    if (!unlocked && hasMainKey()) ask();
  }, [unlocked, ask]);

  return (
    <View className="flex-1 bg-bg">
      {opened ? children : null}
      {unlocked ? null : (
        <View
          className="absolute inset-0 items-center justify-center gap-6 bg-bg"
          accessibilityViewIsModal
          testID="splash"
        >
          <Logo large />
          <Text variant="title">Logos</Text>
          {failed ? (
            <ActionButton
              icon="finger"
              label="Unlock"
              onPress={() => {
                setFailed(false);
                ask();
              }}
            />
          ) : (
            <View className="flex-row items-center gap-2">
              <AppIcon name="refresh" size={16} color="accent" />
              <Text variant="sub">{`Unlocking with ${name}`}</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}
