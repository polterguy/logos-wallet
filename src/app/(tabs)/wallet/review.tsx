import { useLocalSearchParams } from 'expo-router';
import { ReviewScreen } from '@/features/wallet';

export default function Route() {
  const p = useLocalSearchParams<{ key: string; economy: string; amount?: string }>();
  return (
    <ReviewScreen
      key={`${p.key}${p.economy}${p.amount}`}
      to={p.key}
      economyId={p.economy}
      amount={p.amount}
    />
  );
}
