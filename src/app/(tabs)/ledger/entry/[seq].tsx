import { useLocalSearchParams } from 'expo-router';
import { EntryDetailScreen } from '@/features/ledger';

export default function Route() {
  const p = useLocalSearchParams<{ seq: string; economy: string }>();
  return <EntryDetailScreen economyId={p.economy} sequence={Number(p.seq)} />;
}
