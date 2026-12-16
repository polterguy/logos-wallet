import { useLocalSearchParams } from 'expo-router';
import { TradeScreen } from '@/features/exchange';

export default function Route() {
  return <TradeScreen hashlock={useLocalSearchParams<{ hashlock: string }>().hashlock} />;
}
