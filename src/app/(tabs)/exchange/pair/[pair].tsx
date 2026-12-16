import { useLocalSearchParams } from 'expo-router';
import { PairScreen } from '@/features/exchange';

export default function Route() {
  const [a, b] = useLocalSearchParams<{ pair: string }>().pair.split('-');
  return <PairScreen a={a} b={b} />;
}
