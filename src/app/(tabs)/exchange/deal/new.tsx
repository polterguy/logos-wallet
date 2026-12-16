import { useLocalSearchParams } from 'expo-router';
import { NewDealScreen } from '@/features/exchange';

export default function Route() {
  return <NewDealScreen {...useLocalSearchParams<{ give?: string; get?: string }>()} />;
}
