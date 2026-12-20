import { Tabs } from 'expo-router/js-tabs';
import { useLayout } from '@/shared/lib/layout';
import { TabBar, type TabItem } from '@/shared/ui/tab-bar';

/** A screen that throws shows a way out, never a dead app (an economy's data must not lock anyone in). */
export { RecoveryScreen as ErrorBoundary } from '@/features/economies';

export const unstable_settings = { anchor: 'wallet' };

const TABS: TabItem[] = [
  { key: 'wallet', label: 'Wallet', icon: 'wallet' },
  { key: 'exchange', label: 'Exchange', icon: 'swap' },
  { key: 'govern', label: 'Govern', icon: 'gov' },
  { key: 'ledger', label: 'Ledger', icon: 'book' },
  { key: 'settings', label: 'Settings', icon: 'cog' },
];

export default function TabsLayout() {
  const { rail } = useLayout();
  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{ headerShown: false, tabBarPosition: rail ? 'left' : 'bottom' }}
      tabBar={({ state, emitter, navigateToTab }) => (
        <TabBar
          items={TABS}
          active={state.index}
          onSelect={(i) => {
            const route = state.routes[i];
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (i !== state.index && !event.defaultPrevented) navigateToTab(route.key);
          }}
        />
      )}
    >
      {TABS.map((t) => (
        <Tabs.Screen key={t.key} name={t.key} options={{ title: t.label }} />
      ))}
    </Tabs>
  );
}
