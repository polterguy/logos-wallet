import { Stack } from 'expo-router/stack';

/** A screen that throws shows a way out, never a dead app (an economy's data must not lock anyone in). */
export { RecoveryScreen as ErrorBoundary } from '@/features/economies';

export const unstable_settings = { anchor: 'index' };

export default function Layout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
