import { useLocalSearchParams } from 'expo-router';
import { EconomySwitcher } from '@/features/economies';
import { SendScreen } from '@/features/wallet';

export default function Route() {
  const p = useLocalSearchParams<{ key?: string; amount?: string }>();
  return <SendScreen to={p.key} amount={p.amount} switcher={<EconomySwitcher />} />;
}
