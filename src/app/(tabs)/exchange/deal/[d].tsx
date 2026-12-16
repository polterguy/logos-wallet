import { useLocalSearchParams } from 'expo-router';
import { CheckLockScreen } from '@/features/exchange';

export default function Route() {
  const { d } = useLocalSearchParams<{ d: string }>();
  return <CheckLockScreen key={d} data={d} />;
}
