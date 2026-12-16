import { useLocalSearchParams } from 'expo-router';
import { EconomyDetailScreen } from '@/features/economies';

export default function Route() {
  return <EconomyDetailScreen id={useLocalSearchParams<{ id: string }>().id} />;
}
