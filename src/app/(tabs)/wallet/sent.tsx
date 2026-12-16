import { useLocalSearchParams } from 'expo-router';
import { SentScreen, type SentParams } from '@/features/wallet';

export default function Route() {
  return <SentScreen {...useLocalSearchParams<SentParams>()} />;
}
