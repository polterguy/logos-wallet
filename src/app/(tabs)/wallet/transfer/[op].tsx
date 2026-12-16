import { useLocalSearchParams } from 'expo-router';
import { TransferDetailScreen } from '@/features/wallet';

export default function Route() {
  const p = useLocalSearchParams<{ op: string; economy: string }>();
  return <TransferDetailScreen economyId={p.economy} operation={p.op} />;
}
