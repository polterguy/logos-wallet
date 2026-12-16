import { Stack } from 'expo-router/stack';

export const unstable_settings = { initialRouteName: 'index' };

export default function Layout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
